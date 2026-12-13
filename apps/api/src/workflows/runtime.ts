import { randomUUID } from 'node:crypto';
import { Command, type BaseCheckpointSaver } from '@langchain/langgraph';
import { roleSchema, type Actor, type Proposal } from '@actionharbor/shared';
import type { Database } from '../database/client.js';
import { ScopedRepository, type Row } from '../repositories/scoped.js';
import type { Planner } from '../agents/providers.js';
import { createGraph } from '../agents/graph.js';
import { databaseError } from '../utils/errors.js';
import { AppError } from '../utils/errors.js';
import { Trace } from '../services/trace.js';
export class WorkflowRuntime {
  constructor(
    private db: Database,
    private planner: Planner,
    private checkpointer: BaseCheckpointSaver,
  ) {}
  async process(runId: string) {
    const owner = randomUUID();
    const claimed = await this.db.rpc('claim_run', { p_run: runId, p_owner: owner });
    if (claimed.error) databaseError(claimed.error);
    if (!claimed.data) return;
    const { data: run, error } = await this.db
      .from('agent_runs')
      .select('*')
      .eq('id', runId)
      .single();
    if (error) databaseError(error);
    const controller = new AbortController();
    const heartbeat = setInterval(() => {
      void this.db
        .from('agent_runs')
        .update({ lease_until: new Date(Date.now() + 300000).toISOString() })
        .eq('id', runId)
        .eq('lease_owner', owner)
        .select('id')
        .then(({ data, error }) => {
          if (error || !data?.length) controller.abort();
        });
    }, 30000);
    let repo: ScopedRepository | undefined;
    try {
      const { data: member, error: memberError } = await this.db
        .from('organization_members')
        .select('role,status')
        .eq('organization_id', run.organization_id)
        .eq('user_id', run.actor_id)
        .single();
      if (memberError || !member || member.status !== 'active')
        throw new Error('ACTOR_NO_LONGER_AUTHORIZED');
      const actor: Actor = {
        userId: String(run.actor_id),
        organizationId: String(run.organization_id),
        role: roleSchema.parse(member.role),
        customerId: member.role === 'customer' ? String(run.customer_id) : null,
      };
      repo = new ScopedRepository(this.db, actor);
      await repo.customer(String(run.customer_id));
      const graph = createGraph(repo, this.planner, this.checkpointer, owner);
      const config = {
        configurable: { thread_id: `${actor.organizationId}:${runId}` },
        recursionLimit: 35,
        signal: controller.signal,
      };
      const snapshot = await graph.getState(config);
      let input: Parameters<typeof graph.invoke>[0];
      if (snapshot.next.length) {
        const waiting = snapshot.tasks.some((t) => t.interrupts && t.interrupts.length > 0);
        if (waiting) {
          const { data: approval, error: approvalError } = await this.db
            .from('approval_requests')
            .select('status')
            .eq('organization_id', actor.organizationId)
            .eq('workflow_id', runId)
            .maybeSingle();
          if (approvalError) databaseError(approvalError);
          if (!approval || approval.status === 'pending') return;
          input = new Command({ resume: 'decision_recorded' });
        } else input = null;
      } else if (snapshot.createdAt) return;
      else {
        const stored = run.input as { message: string; directProposal?: Proposal };
        input = {
          runId,
          actor,
          customerId: String(run.customer_id),
          conversationId: String(run.conversation_id),
          message: stored.message,
          directProposal: stored.directProposal ?? null,
          proposal: null,
          order: null,
          operationId: null,
          decision: null,
          response: '',
          needsHuman: false,
        };
      }
      await graph.invoke(input, config);
      const after = await repo.one('agent_runs', runId);
      if (after.status === 'PENDING_APPROVAL') {
        const response = await this.db.from('messages').upsert(
          {
            organization_id: actor.organizationId,
            conversation_id: run.conversation_id,
            sender_type: 'agent',
            message:
              'This request requires administrator approval. It is saved and waiting for review; no operation has been executed.',
            request_key: `waiting:${runId}`,
            metadata: { runId },
          },
          { onConflict: 'conversation_id,request_key' },
        );
        if (response.error) databaseError(response.error);
      }
    } catch (error) {
      const summary =
        error instanceof Error && error.message === 'ACTOR_NO_LONGER_AUTHORIZED'
          ? 'Actor no longer authorized.'
          : 'Workflow interrupted. Inspect the trace and retry safely.';
      if (repo)
        await new Trace(repo, runId).event('WORKFLOW_INTERRUPTED', 'runtime', 'failed', {
          summary,
        });
      const failed = await this.db
        .from('agent_runs')
        .update({ error_summary: summary })
        .eq('id', runId)
        .eq('lease_owner', owner);
      if (failed.error) databaseError(failed.error);
      if (error instanceof AppError && [403, 404, 409].includes(error.status)) {
        const stopped = await this.db.rpc('fail_workflow', {
          p_run: runId,
          p_owner: owner,
          p_summary:
            'This request needs human review because current policy, approval, or authorization no longer permits it.',
        });
        if (stopped.error) databaseError(stopped.error);
      }
      // Leave the graph checkpoint resumable; bounded durable worker retries recover failures.
    } finally {
      clearInterval(heartbeat);
      const released = await this.db
        .from('agent_runs')
        .update({ lease_until: null, lease_owner: null })
        .eq('id', runId)
        .eq('lease_owner', owner);
      if (released.error) databaseError(released.error);
    }
  }
  async recover() {
    const { data, error } = await this.db
      .from('agent_runs')
      .select('id,status,attempts')
      .is('completed_at', null)
      .neq('status', 'PENDING_APPROVAL')
      .or(`lease_until.is.null,lease_until.lt.${new Date().toISOString()}`)
      .order('started_at')
      .limit(20);
    if (error) databaseError(error);
    // Waiting approvals must not occupy the queue page and starve newly received work.
    const decided = await this.db
      .from('approval_requests')
      .select('workflow_id,agent_runs!inner(status,completed_at)')
      .neq('status', 'pending')
      .eq('agent_runs.status', 'PENDING_APPROVAL')
      .is('agent_runs.completed_at', null)
      .limit(20);
    if (decided.error) databaseError(decided.error);
    for (const approval of decided.data ?? []) await this.process(String(approval.workflow_id));
    for (const row of data ?? []) {
      if (Number(row.attempts) >= 10) {
        const failed = await this.db.rpc('fail_workflow', {
          p_run: row.id,
          p_owner: null,
          p_summary: 'Retry budget exhausted. Human support review has been requested.',
        });
        if (failed.error) databaseError(failed.error);
        continue;
      }
      if (row.status === 'PENDING_APPROVAL') {
        const pending = await this.db
          .from('approval_requests')
          .select('status')
          .eq('workflow_id', row.id)
          .maybeSingle();
        if (pending.error) databaseError(pending.error);
        if (!pending.data || pending.data.status === 'pending') continue;
      }
      await this.process(String(row.id));
    }
  }
  async inspect(repo: ScopedRepository, runId: string): Promise<Row> {
    await repo.one('agent_runs', runId);
    repo.requireStaff();
    const graph = createGraph(repo, this.planner, this.checkpointer);
    const state = await graph.getState({
      configurable: { thread_id: `${repo.actor.organizationId}:${runId}` },
    });
    return {
      next: state.next,
      checkpoint: state.config.configurable?.checkpoint_id ?? null,
      createdAt: state.createdAt ?? null,
      waiting: state.tasks.some((t) => !!t.interrupts?.length),
    };
  }
}
