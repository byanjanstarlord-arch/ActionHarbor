import { z } from 'zod';
import { uuid, money, policyRulesSchema, type Order, type Proposal } from '@actionharbor/shared';
import type { ScopedRepository, Row } from '../repositories/scoped.js';
import { Trace } from '../services/trace.js';
import { AppError, databaseError } from '../utils/errors.js';
const schemas = {
  lookup_order: z.object({ orderNumber: z.string().max(80).nullable() }).strict(),
  lookup_policy: z.object({ category: z.literal('operations') }).strict(),
  create_ticket: z
    .object({
      subject: z.string().min(3).max(180),
      description: z.string().min(3).max(6000),
      priority: z.enum(['normal', 'high', 'urgent']),
    })
    .strict(),
  draft_refund: z
    .object({
      orderId: uuid,
      amountMinor: money,
      reason: z.string().min(1).max(2000),
      damaged: z.boolean(),
    })
    .strict(),
  execute_refund: z.object({ operationId: uuid }).strict(),
  execute_cancellation: z.object({ operationId: uuid }).strict(),
  cancel_order: z
    .object({
      orderId: uuid,
      amountMinor: money,
      reason: z.string().min(1).max(2000),
      damaged: z.boolean(),
    })
    .strict(),
  escalate_to_human: z
    .object({ reason: z.string().min(1).max(6000), priority: z.enum(['normal', 'high', 'urgent']) })
    .strict(),
  checkpoint_store: z.object({}).strict(),
  mock_order_db: z.object({}).strict(),
};
const descriptions: Record<keyof typeof schemas, string> = {
  lookup_order: 'Read orders belonging to this workflow’s customer.',
  lookup_policy: 'Read the active structured operations policy.',
  create_ticket: 'Create a persistent support ticket.',
  draft_refund: 'Prepare a policy-evaluated refund; never execute it.',
  execute_refund: 'Execute a database-authorized simulated refund exactly once.',
  execute_cancellation: 'Execute a database-authorized mock cancellation exactly once.',
  cancel_order: 'Prepare a policy-evaluated cancellation.',
  escalate_to_human: 'Create a human support escalation and update the conversation.',
  checkpoint_store: 'Internal PostgreSQL LangGraph checkpointer; unavailable to the model.',
  mock_order_db: 'Bounded commerce repository access; no SQL exposed.',
};
const orderOutput = z.object({
  id: uuid,
  organization_id: uuid,
  customer_id: uuid,
  order_number: z.string(),
  total_minor: money,
  currency: z.literal('INR'),
  payment_status: z.enum(['paid', 'pending', 'refunded']),
  fulfillment_status: z.enum(['unfulfilled', 'processing', 'shipped', 'delivered', 'cancelled']),
  delivery_date: z.string().nullable(),
  created_at: z.string(),
});
const policyResult = z.object({
  decision: z.enum(['ALLOW', 'REQUIRE_HUMAN_APPROVAL', 'DENY']),
  reason: z.string(),
  policyIds: z.array(uuid),
  policyVersions: z.array(z.number().int()),
  evaluatedAt: z.string(),
  evidence: z.array(z.string()),
  risk: z.enum(['low', 'high']),
});
const ticketOutput = z.object({
  id: uuid,
  status: z.enum(['open', 'in_progress', 'resolved']),
  created_at: z.string(),
});
const operationOutput = z.object({
  id: uuid,
  workflow_id: uuid,
  status: z.enum(['eligible', 'pending_approval', 'denied', 'rejected', 'executed']),
  policy_result: policyResult,
});
const executionOutput = z
  .object({
    operationId: uuid,
    transactionId: uuid,
    action: z.enum(['refund', 'cancel']),
    amountMinor: money,
    simulated: z.literal(true),
    status: z.literal('completed'),
  })
  .strict();
const outputs: Record<keyof typeof schemas, z.ZodType> = {
  lookup_order: z.object({ orders: z.array(orderOutput) }).strict(),
  lookup_policy: z
    .object({
      policy: z
        .object({
          id: uuid,
          version: z.number().int(),
          rules: policyRulesSchema,
          active: z.boolean(),
          organization_id: uuid,
        })
        .nullable(),
    })
    .strict(),
  create_ticket: ticketOutput,
  draft_refund: operationOutput,
  execute_refund: executionOutput,
  execute_cancellation: executionOutput,
  cancel_order: operationOutput,
  escalate_to_human: ticketOutput,
  checkpoint_store: z.object({ checkpointId: z.string(), threadId: z.string() }).strict(),
  mock_order_db: z.object({ orders: z.array(orderOutput) }).strict(),
};
export const toolRegistry = Object.entries(schemas).map(([name, schema]) => ({
  name,
  description: descriptions[name as keyof typeof schemas],
  inputSchema: z.toJSONSchema(schema),
  outputSchema: z.toJSONSchema(outputs[name as keyof typeof schemas]),
  permission:
    'Authenticated organization member; workflow customer scope; execution also requires database policy and persisted approval.',
  risk: ['execute_refund', 'execute_cancellation', 'cancel_order', 'draft_refund'].includes(name)
    ? 'high'
    : 'low',
  availability: [
    'checkpoint_store',
    'mock_order_db',
    'execute_refund',
    'execute_cancellation',
  ].includes(name)
    ? 'internal'
    : 'available',
}));
export class Tools {
  private calls = 0;
  constructor(
    private repo: ScopedRepository,
    private runId: string,
    private customerId: string,
    private conversationId: string,
    private trace: Trace,
    private owner?: string,
  ) {}
  async invoke(name: keyof typeof schemas, input: unknown): Promise<Row> {
    if (++this.calls > 16) throw new AppError(429, 'TOOL_BUDGET', 'Tool budget exceeded.');
    const started = Date.now();
    const value = schemas[name].parse(input);
    try {
      const result = outputs[name].parse(await this.perform(name, value as Row)) as Row;
      await this.trace.event(
        'TOOL_COMPLETED',
        'tools',
        'success',
        {
          resultId: result.id ?? result.operationId ?? null,
          count: result.orders instanceof Array ? result.orders.length : undefined,
          policyDecision: (result.policy_result as Row | undefined)?.decision,
        },
        name,
        Date.now() - started,
        value as Row,
      );
      return result;
    } catch (error) {
      await this.trace.event(
        'TOOL_FAILED',
        'tools',
        'failed',
        { code: error instanceof AppError ? error.code : 'TOOL_ERROR' },
        name,
        Date.now() - started,
      );
      throw error;
    }
  }
  private async perform(name: keyof typeof schemas, input: Row): Promise<Row> {
    await this.repo.customer(this.customerId);
    if (name === 'lookup_order') {
      const filters: Record<string, string> = { customer_id: this.customerId };
      if (input.orderNumber) filters.order_number = String(input.orderNumber);
      return { orders: await this.repo.list<Order>('orders', filters, 0, 20) };
    }
    if (name === 'lookup_policy') {
      // Customers may use a policy through the backend; policy administration remains staff-only.
      const { data, error } = await this.repo.db
        .from('policies')
        .select('id,version,rules,active,organization_id')
        .eq('organization_id', this.repo.actor.organizationId)
        .eq('active', true)
        .eq('category', 'operations')
        .maybeSingle();
      if (error) databaseError(error);
      return { policy: data };
    }
    if (name === 'create_ticket' || name === 'escalate_to_human') {
      const { data: existing, error } = await this.repo.db
        .from('support_tickets')
        .select('*')
        .eq('organization_id', this.repo.actor.organizationId)
        .eq('workflow_id', this.runId)
        .maybeSingle();
      if (error) databaseError(error);
      const ticket =
        existing ??
        (await this.repo.insert('support_tickets', {
          customer_id: this.customerId,
          conversation_id: this.conversationId,
          workflow_id: this.runId,
          subject: name === 'create_ticket' ? input.subject : 'Human review requested',
          description: input.description ?? input.reason,
          category: 'general',
          priority: input.priority ?? 'normal',
        }));
      if (name === 'escalate_to_human') {
        const { error: updateError } = await this.repo.db
          .from('conversations')
          .update({ status: 'escalated', updated_at: new Date().toISOString() })
          .eq('organization_id', this.repo.actor.organizationId)
          .eq('id', this.conversationId)
          .eq('customer_id', this.customerId);
        if (updateError) databaseError(updateError);
      }
      return ticket as Row;
    }
    if (name === 'draft_refund' || name === 'cancel_order') {
      const order = await this.repo.one<Order>('orders', String(input.orderId));
      if (order.customer_id !== this.customerId)
        throw new AppError(404, 'NOT_FOUND', 'Order not found.');
      return this.repo.rpc('prepare_operation', {
        p_run: this.runId,
        p_order: order.id,
        p_action: name === 'draft_refund' ? 'refund' : 'cancel',
        p_amount: input.amountMinor,
        p_reason: input.reason,
        p_damaged: input.damaged,
      });
    }
    if (name === 'execute_refund' || name === 'execute_cancellation') {
      const operation = await this.repo.one('operation_requests', String(input.operationId));
      if (operation.workflow_id !== this.runId || operation.customer_id !== this.customerId)
        throw new AppError(403, 'FORBIDDEN', 'Operation scope mismatch.');
      if (operation.action_type !== (name === 'execute_refund' ? 'refund' : 'cancel'))
        throw new AppError(403, 'FORBIDDEN', 'Execution capability does not match the proposal.');
      if (!this.owner)
        throw new AppError(403, 'NO_EXECUTION_LEASE', 'This run has no execution lease.');
      return this.repo.rpc('execute_operation', {
        p_operation: input.operationId,
        p_owner: this.owner,
      });
    }
    throw new AppError(
      403,
      'INTERNAL_TOOL',
      'This capability is controlled by the workflow runtime.',
    );
  }
}
export function toolForProposal(proposal: Proposal) {
  return proposal.tool;
}
