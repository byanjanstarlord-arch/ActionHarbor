import { z } from 'zod';

export const uuid = z.uuid();
export const money = z.number().int().min(1).max(100_000_000_00);
export const roleSchema = z.enum(['platform_owner', 'org_admin', 'support_agent', 'customer']);
export type Role = z.infer<typeof roleSchema>;
export const states = [
  'RECEIVED',
  'ANALYZING',
  'CONTEXT_RETRIEVAL',
  'PLANNING',
  'TOOL_SELECTED',
  'POLICY_CHECK',
  'PENDING_APPROVAL',
  'APPROVED',
  'REJECTED',
  'EXECUTING',
  'COMPLETED',
  'ESCALATED',
  'FAILED',
  'CANCELLED',
] as const;
export type WorkflowStatus = (typeof states)[number];
export const transitions: Record<WorkflowStatus, readonly WorkflowStatus[]> = {
  RECEIVED: ['ANALYZING', 'FAILED', 'CANCELLED'],
  ANALYZING: ['CONTEXT_RETRIEVAL', 'ESCALATED', 'FAILED'],
  CONTEXT_RETRIEVAL: ['PLANNING', 'ESCALATED', 'FAILED'],
  PLANNING: ['TOOL_SELECTED', 'ESCALATED', 'FAILED'],
  TOOL_SELECTED: ['POLICY_CHECK', 'EXECUTING', 'ESCALATED', 'FAILED'],
  POLICY_CHECK: ['PENDING_APPROVAL', 'EXECUTING', 'REJECTED', 'FAILED'],
  PENDING_APPROVAL: ['APPROVED', 'REJECTED', 'CANCELLED', 'FAILED'],
  APPROVED: ['EXECUTING', 'REJECTED', 'FAILED'],
  EXECUTING: ['COMPLETED', 'ESCALATED', 'FAILED'],
  COMPLETED: [],
  ESCALATED: [],
  REJECTED: [],
  FAILED: [],
  CANCELLED: [],
};
export function assertTransition(from: WorkflowStatus, to: WorkflowStatus) {
  if (from !== to && !transitions[from].includes(to))
    throw new Error(`Invalid transition: ${from} → ${to}`);
}
export interface Actor {
  userId: string;
  organizationId: string;
  role: Role;
  customerId: string | null;
}
export function isAdmin(role: Role) {
  return role === 'org_admin' || role === 'platform_owner';
}
export function canAccess(actor: Actor, organizationId: string, customerId?: string) {
  return (
    actor.organizationId === organizationId &&
    (actor.role !== 'customer' || (!!actor.customerId && actor.customerId === customerId))
  );
}
export const policyRulesSchema = z
  .object({
    refundWindowDays: z.number().int().min(1).max(365),
    autoRefundLimitMinor: z.number().int().min(0).max(100_000_000_00),
    damagedRequiresReview: z.boolean(),
    shippedCancellation: z.enum(['deny', 'review']),
    cancellationRequiresApproval: z.boolean(),
  })
  .strict();
export const defaultRules: z.infer<typeof policyRulesSchema> = {
  refundWindowDays: 30,
  autoRefundLimitMinor: 500000,
  damagedRequiresReview: false,
  shippedCancellation: 'deny',
  cancellationRequiresApproval: false,
};
export interface Policy {
  id: string;
  version: number;
  rules: z.infer<typeof policyRulesSchema>;
  active: boolean;
  organization_id: string;
}
export interface Order {
  id: string;
  organization_id: string;
  customer_id: string;
  order_number: string;
  total_minor: number;
  currency: string;
  payment_status: string;
  fulfillment_status: string;
  delivery_date: string | null;
  created_at: string;
}
export const proposalSchema = z
  .object({
    tool: z.enum([
      'lookup_order',
      'draft_refund',
      'cancel_order',
      'create_ticket',
      'escalate_to_human',
    ]),
    orderNumber: z.string().max(80).nullable(),
    amountMinor: money.nullable(),
    reason: z.string().min(1).max(2000),
    damaged: z.boolean(),
  })
  .strict();
export type Proposal = z.infer<typeof proposalSchema>;
export interface PolicyResult {
  decision: 'ALLOW' | 'REQUIRE_HUMAN_APPROVAL' | 'DENY';
  reason: string;
  policyIds: string[];
  policyVersions: number[];
  evaluatedAt: string;
  evidence: string[];
  risk: 'low' | 'high';
}
export const messageSchema = z
  .object({ message: z.string().trim().min(1).max(6000), requestId: uuid })
  .strict();
export const conversationSchema = z.object({ customerId: uuid.optional() }).strict();
export const ticketSchema = z
  .object({
    customerId: uuid.optional(),
    conversationId: uuid.optional(),
    subject: z.string().trim().min(3).max(180),
    description: z.string().trim().min(3).max(6000),
    category: z.enum(['delivery', 'refund', 'cancellation', 'general']),
    priority: z.enum(['low', 'normal', 'high', 'urgent']),
  })
  .strict();
export const refundSchema = z
  .object({
    orderId: uuid,
    amountMinor: money,
    reason: z.string().trim().min(3).max(2000),
    damaged: z.boolean().default(false),
    requestId: uuid,
  })
  .strict();
export const cancelSchema = z
  .object({ orderId: uuid, reason: z.string().trim().min(3).max(2000), requestId: uuid })
  .strict();
export const decisionSchema = z.object({ reason: z.string().trim().min(3).max(2000) }).strict();
export const policySchema = z
  .object({
    name: z.string().trim().min(3).max(100),
    rules: policyRulesSchema,
    active: z.boolean(),
    expectedVersion: z.number().int().min(0),
  })
  .strict();
export const formatMoney = (minor: number, currency = 'INR') =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 2 }).format(
    minor / 100,
  );
