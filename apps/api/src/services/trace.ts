import { type WorkflowStatus } from '@actionharbor/shared';
import type { ScopedRepository, Row } from '../repositories/scoped.js';
import { redact } from '../utils/redact.js';
export class Trace {
  constructor(
    private repo: ScopedRepository,
    public runId: string,
  ) {}
  async event(
    event: string,
    node: string,
    status: string,
    summary: Row = {},
    tool?: string,
    duration?: number,
    input?: Row,
  ) {
    await this.repo.insert('agent_events', {
      agent_run_id: this.runId,
      event_type: event,
      node_name: node,
      tool_name: tool ?? null,
      status,
      output_summary: redact(summary),
      input_summary: input ? redact(input) : null,
      duration_ms: duration ?? null,
    });
  }
  async move(to: WorkflowStatus, node: string) {
    await this.repo.rpc('transition_run', { p_run: this.runId, p_to: to, p_node: node });
  }
}
