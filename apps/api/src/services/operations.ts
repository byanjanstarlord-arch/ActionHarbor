import { type Proposal, type Order } from '@actionharbor/shared';
import type { ScopedRepository, Row } from '../repositories/scoped.js';
import type { WorkflowRuntime } from '../workflows/runtime.js';
export class Operations {
  constructor(private runtime: WorkflowRuntime) {}
  async message(
    repo: ScopedRepository,
    conversationId: string,
    requestId: string,
    message: string,
    directProposal?: Proposal,
  ) {
    await repo.one('conversations', conversationId);
    const run = await repo.rpc('enqueue_run', {
      p_conversation: conversationId,
      p_request: requestId,
      p_input: { message, ...(directProposal ? { directProposal } : {}) },
    });
    // Durable enqueue commits first; the worker can recover if this process exits now.
    void this.runtime.process(String(run.id)).catch(() => {
      /* Recovery worker retries the persisted run. */
    });
    return run;
  }
  async request(
    repo: ScopedRepository,
    orderId: string,
    requestId: string,
    action: 'refund' | 'cancel',
    reason: string,
    amountMinor?: number,
    damaged = false,
  ): Promise<Row> {
    const order = await repo.one<Order>('orders', orderId);
    await repo.customer(order.customer_id);
    const proposal: Proposal = {
      tool: action === 'refund' ? 'draft_refund' : 'cancel_order',
      orderNumber: order.order_number,
      amountMinor: amountMinor ?? order.total_minor,
      reason,
      damaged,
    };
    const run = await repo.rpc('enqueue_action_run', {
      p_order: order.id,
      p_request: requestId,
      p_input: {
        message: `${action === 'refund' ? 'Refund' : 'Cancel'} request for ${order.order_number}: ${reason}`,
        directProposal: proposal,
      },
    });
    void this.runtime.process(String(run.id)).catch(() => {
      /* Durable recovery retries. */
    });
    return run;
  }
}
