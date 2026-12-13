import { canAccess, isAdmin, type Actor } from '@actionharbor/shared';
import type { Database } from '../database/client.js';
import { AppError, databaseError } from '../utils/errors.js';

export type Row = Record<string, unknown>;
const customerTables = new Set([
  'customers',
  'orders',
  'conversations',
  'support_tickets',
  'operation_requests',
  'refund_requests',
  'cancellation_requests',
  'agent_runs',
  'notifications',
]);
const staffTables = new Set([
  'policies',
  'policy_versions',
  'approval_requests',
  'agent_events',
  'evaluation_runs',
  'audit_logs',
  'organization_members',
  'refund_transactions',
  'products',
  'order_items',
]);
export class ScopedRepository {
  constructor(
    public db: Database,
    public actor: Actor,
  ) {}
  requireAdmin() {
    if (!isAdmin(this.actor.role))
      throw new AppError(403, 'FORBIDDEN', 'Administrator access is required.');
  }
  requireStaff() {
    if (this.actor.role === 'customer')
      throw new AppError(403, 'FORBIDDEN', 'Staff access is required.');
  }
  query(table: string) {
    if (!customerTables.has(table) && !staffTables.has(table))
      throw new Error('Unsupported repository table');
    if (staffTables.has(table)) this.requireStaff();
    let q = this.db.from(table).select('*').eq('organization_id', this.actor.organizationId);
    if (this.actor.role === 'customer') {
      if (!this.actor.customerId)
        throw new AppError(
          403,
          'CUSTOMER_NOT_LINKED',
          'Your account needs to be linked to a customer.',
        );
      q = q.eq(table === 'customers' ? 'id' : 'customer_id', this.actor.customerId);
    }
    return q;
  }
  async list<T = Row>(
    table: string,
    filters: Record<string, string> = {},
    page = 0,
    limit = 100,
  ): Promise<T[]> {
    let q = this.query(table);
    for (const [key, value] of Object.entries(filters)) q = q.eq(key, value);
    const { data, error } = await q
      .order(table === 'agent_runs' ? 'started_at' : 'created_at', { ascending: false })
      .range(page * limit, page * limit + limit - 1);
    if (error) databaseError(error);
    return data as T[];
  }
  async one<T = Row>(table: string, id: string): Promise<T> {
    const { data, error } = await this.query(table).eq('id', id).single();
    if (error) databaseError(error);
    return data as T;
  }
  async customer(id?: string) {
    const customerId = this.actor.role === 'customer' ? this.actor.customerId : id;
    if (!customerId)
      throw new AppError(400, 'CUSTOMER_REQUIRED', 'Choose the customer for this request.');
    const customer = await this.one('customers', customerId);
    if (
      !canAccess(this.actor, String(customer.organization_id), String(customer.id)) ||
      (this.actor.role === 'customer' && customer.user_id !== this.actor.userId)
    )
      throw new AppError(403, 'FORBIDDEN', 'Customer access denied.');
    return customerId;
  }
  async messages(conversationId: string) {
    await this.one('conversations', conversationId);
    const { data, error } = await this.db
      .from('messages')
      .select('*')
      .eq('organization_id', this.actor.organizationId)
      .eq('conversation_id', conversationId)
      .order('created_at')
      .limit(500);
    if (error) databaseError(error);
    return data as Row[];
  }
  async insert<T = Row>(table: string, row: Row): Promise<T> {
    // Only server-constructed, validated data reaches this method. Never spread a request body.
    const { data, error } = await this.db
      .from(table)
      .insert({ ...row, organization_id: this.actor.organizationId })
      .select()
      .single();
    if (error) databaseError(error);
    return data as T;
  }
  async rpc<T = Row>(name: string, args: Row): Promise<T> {
    const { data, error } = await this.db.rpc(name, {
      ...args,
      p_org: this.actor.organizationId,
      p_actor: this.actor.userId,
    });
    if (error) databaseError(error);
    return data as T;
  }
  async audit(action: string, resourceId: string, summary: Row = {}) {
    await this.insert('audit_logs', {
      actor_id: this.actor.userId,
      action,
      resource_id: resourceId,
      summary,
    });
  }
}
