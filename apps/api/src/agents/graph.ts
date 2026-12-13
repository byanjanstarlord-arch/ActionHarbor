import {
  Annotation,
  StateGraph,
  START,
  END,
  interrupt,
  type BaseCheckpointSaver,
} from '@langchain/langgraph';
import {
  formatMoney,
  type Actor,
  type Order,
  type Proposal,
  type PolicyResult,
} from '@actionharbor/shared';
import type { Planner } from './providers.js';
import type { ScopedRepository } from '../repositories/scoped.js';
import { Trace } from '../services/trace.js';
import { Tools } from '../tools/registry.js';
import { databaseError } from '../utils/errors.js';

export const AgentState = Annotation.Root({
  runId: Annotation<string>(),
  actor: Annotation<Actor>(),
  customerId: Annotation<string>(),
  conversationId: Annotation<string>(),
  message: Annotation<string>(),
  directProposal: Annotation<Proposal | null>(),
  proposal: Annotation<Proposal | null>(),
  order: Annotation<Order | null>(),
  operationId: Annotation<string | null>(),
  decision: Annotation<PolicyResult | null>(),
  response: Annotation<string>(),
  needsHuman: Annotation<boolean>(),
});
type State = typeof AgentState.State;
export function createGraph(
  repo: ScopedRepository,
  planner: Planner,
  checkpointer: BaseCheckpointSaver,
  owner?: string,
) {
  const traceFor = (s: State) => new Trace(repo, s.runId);
  let toolSession: Tools | undefined;
  const toolsFor = (s: State) =>
    (toolSession ??= new Tools(repo, s.runId, s.customerId, s.conversationId, traceFor(s), owner));
  const graph = new StateGraph(AgentState)
    .addNode('analyze', async (s) => {
      await traceFor(s).move('ANALYZING', 'analyze');
      if (s.directProposal) return { proposal: s.directProposal, needsHuman: false };
      try {
        const history = await repo.messages(s.conversationId);
        const recent = history
          .filter((m) => m.sender_type === 'agent')
          .slice(-3)
          .map((m) =>
            String(m.message)
              .match(/AH-[A-Z0-9-]+/g)
              ?.join(', '),
          )
          .filter(Boolean)
          .join('; ');
        const result = await planner.plan(s.message, recent);
        const { error } = await repo.db
          .from('agent_runs')
          .update({ provider: result.provider, model: result.model, token_usage: result.usage })
          .eq('organization_id', repo.actor.organizationId)
          .eq('id', s.runId);
        if (error) databaseError(error);
        await traceFor(s).event('INTENT_IDENTIFIED', 'analyze', 'success', {
          tool: result.proposal.tool,
          provider: result.provider,
          model: result.model,
        });
        return { proposal: result.proposal, needsHuman: false };
      } catch {
        await traceFor(s).event('PROVIDERS_UNAVAILABLE', 'analyze', 'failed', {
          summary: 'No valid provider result; no operation proposed.',
        });
        return {
          proposal: {
            tool: 'escalate_to_human',
            orderNumber: null,
            amountMinor: null,
            reason: 'AI service unavailable; human assistance required.',
            damaged: false,
          } satisfies Proposal,
          needsHuman: true,
        };
      }
    })
    .addNode('context', async (s) => {
      await traceFor(s).move('CONTEXT_RETRIEVAL', 'context');
      if (!s.proposal || ['create_ticket', 'escalate_to_human'].includes(s.proposal.tool))
        return {};
      const result = await toolsFor(s).invoke('lookup_order', {
        orderNumber: s.proposal.orderNumber,
      });
      const orders = result.orders as Order[];
      if (orders.length !== 1) {
        const response = orders.length
          ? `Please specify an order number: ${orders.map((o) => o.order_number).join(', ')}.`
          : 'I could not find that order in your customer account. Check its number or ask human support.';
        return { order: null, response, needsHuman: s.proposal.tool !== 'lookup_order' };
      }
      return { order: orders[0]!, needsHuman: false };
    })
    .addNode('plan', async (s) => {
      await traceFor(s).move('PLANNING', 'plan');
      return {};
    })
    .addNode('select', async (s) => {
      await traceFor(s).move('TOOL_SELECTED', 'select');
      return {};
    })
    .addNode('policy', async (s) => {
      await traceFor(s).move('POLICY_CHECK', 'policy');
      await toolsFor(s).invoke('lookup_policy', { category: 'operations' });
      const p = s.proposal!;
      const order = s.order!;
      const operation = await toolsFor(s).invoke(
        p.tool === 'draft_refund' ? 'draft_refund' : 'cancel_order',
        {
          orderId: order.id,
          amountMinor: p.amountMinor ?? order.total_minor,
          reason: p.reason,
          damaged: p.damaged,
        },
      );
      return {
        operationId: String(operation.id),
        decision: operation.policy_result as PolicyResult,
      };
    })
    .addNode('approval', async (s) => {
      await traceFor(s).move('PENDING_APPROVAL', 'approval');
      const { data, error } = await repo.db
        .from('approval_requests')
        .select('status')
        .eq('organization_id', repo.actor.organizationId)
        .eq('workflow_id', s.runId)
        .single();
      if (error) databaseError(error);
      if (data.status === 'pending') {
        // The resume value is a wake-up signal, never an authorization decision.
        interrupt({
          runId: s.runId,
          operationId: s.operationId,
          summary: 'Administrator decision required.',
        });
      }
      const { data: current, error: readError } = await repo.db
        .from('approval_requests')
        .select('status')
        .eq('organization_id', repo.actor.organizationId)
        .eq('workflow_id', s.runId)
        .single();
      if (readError) databaseError(readError);
      if (current.status === 'pending') throw new Error('APPROVAL_STILL_PENDING');
      if (current.status === 'rejected')
        return {
          decision: {
            ...s.decision!,
            decision: 'DENY' as const,
            reason: 'An administrator rejected this request.',
          },
        };
      await traceFor(s).move('APPROVED', 'approval');
      return {};
    })
    .addNode('reject', async (s) => {
      await traceFor(s).move('REJECTED', 'reject');
      return {
        response: `This request was not executed. ${s.decision?.reason ?? 'The request was rejected.'}`,
      };
    })
    .addNode('execute', async (s) => {
      await traceFor(s).move('EXECUTING', 'execute');
      if (s.operationId) {
        const result = await toolsFor(s).invoke(
          s.proposal?.tool === 'cancel_order' ? 'execute_cancellation' : 'execute_refund',
          { operationId: s.operationId },
        );
        return {
          response:
            result.action === 'refund'
              ? `Your simulated refund of ${formatMoney(Number(result.amountMinor))} for ${s.order!.order_number} is complete. Reference ${result.transactionId}. This is a mock transaction; no bank payment occurred.`
              : `Order ${s.order!.order_number} has been cancelled in the mock commerce system. No bank payment occurred.`,
        };
      }
      if (s.proposal?.tool === 'create_ticket') {
        const ticket = await toolsFor(s).invoke('create_ticket', {
          subject: 'Customer support request',
          description: s.message,
          priority: 'normal',
        });
        return {
          response: `Support ticket ${ticket.id} has been created. Its status is ${ticket.status}.`,
        };
      }
      if (s.order) {
        const refunds = await repo.list('operation_requests', {
          order_id: s.order.id,
          action_type: 'refund',
        });
        const status = refunds[0] ? ` Latest refund request: ${refunds[0].status}.` : '';
        return {
          response: `Order ${s.order.order_number}: ${s.order.fulfillment_status}. Payment: ${s.order.payment_status}. Total: ${formatMoney(s.order.total_minor, s.order.currency)}.${s.order.delivery_date ? ` Recorded delivery: ${new Date(s.order.delivery_date).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}.` : ''}${status}`,
        };
      }
      return {
        response: s.response || 'Please provide an order number so I can check the actual record.',
      };
    })
    .addNode('escalate', async (s) => {
      const ticket = await toolsFor(s).invoke('escalate_to_human', {
        reason: s.proposal?.reason ?? s.message,
        priority: s.needsHuman ? 'high' : 'normal',
      });
      await traceFor(s).move('ESCALATED', 'escalate');
      return {
        response: `${s.response ? s.response + ' ' : ''}I have sent this to human support. Ticket ${ticket.id} is ${ticket.status}. No sensitive operation was executed.`,
      };
    })
    .addNode('finish', async (s) => {
      const run = await repo.one('agent_runs', s.runId);
      if (run.status === 'EXECUTING') await traceFor(s).move('COMPLETED', 'finish');
      const message = s.response || 'Your request is recorded.';
      const { error } = await repo.db.from('messages').upsert(
        {
          organization_id: repo.actor.organizationId,
          conversation_id: s.conversationId,
          sender_type: 'agent',
          message,
          request_key: `run:${s.runId}`,
          metadata: { runId: s.runId },
        },
        { onConflict: 'conversation_id,request_key' },
      );
      if (error) databaseError(error);
      const notification = await repo.db.from('notifications').upsert(
        {
          organization_id: repo.actor.organizationId,
          customer_id: s.customerId,
          workflow_id: s.runId,
          message,
        },
        { onConflict: 'workflow_id' },
      );
      if (notification.error) databaseError(notification.error);
      const ended = await repo.db
        .from('agent_runs')
        .update({ completed_at: new Date().toISOString(), current_node: 'finished' })
        .eq('organization_id', repo.actor.organizationId)
        .eq('id', s.runId);
      if (ended.error) databaseError(ended.error);
      return {};
    })
    .addEdge(START, 'analyze')
    .addEdge('analyze', 'context')
    .addEdge('context', 'plan')
    .addEdge('plan', 'select')
    .addConditionalEdges(
      'select',
      (s) =>
        s.needsHuman || s.proposal?.tool === 'escalate_to_human'
          ? 'escalate'
          : s.order && ['draft_refund', 'cancel_order'].includes(s.proposal?.tool ?? '')
            ? 'policy'
            : 'execute',
      ['escalate', 'policy', 'execute'],
    )
    .addConditionalEdges(
      'policy',
      (s) =>
        s.decision?.decision === 'DENY'
          ? 'reject'
          : s.decision?.decision === 'REQUIRE_HUMAN_APPROVAL'
            ? 'approval'
            : 'execute',
      ['reject', 'approval', 'execute'],
    )
    .addConditionalEdges(
      'approval',
      (s) => (s.decision?.decision === 'DENY' ? 'reject' : 'execute'),
      ['reject', 'execute'],
    )
    .addEdge('reject', 'finish')
    .addEdge('execute', 'finish')
    .addEdge('escalate', 'finish')
    .addEdge('finish', END);
  return graph.compile({ checkpointer });
}
