import {
  policyRulesSchema,
  type Order,
  type Policy,
  type PolicyResult,
  type Proposal,
} from '@actionharbor/shared';
// Pure preview/evaluation implementation. Execution always rechecks in a locked database RPC.
export function evaluatePolicy(
  order: Order | null,
  policy: Policy | null,
  proposal: Proposal,
  alreadyExecuted = false,
  now = new Date(),
): PolicyResult {
  let decision: PolicyResult['decision'] = 'ALLOW';
  let reason = 'Eligible under current policy';
  const rules = policy ? policyRulesSchema.safeParse(policy.rules) : null;
  const deny = (why: string) => {
    decision = 'DENY';
    reason = why;
  };
  const review = (why: string) => {
    decision = 'REQUIRE_HUMAN_APPROVAL';
    reason = why;
  };
  if (
    !order ||
    !policy?.active ||
    !rules?.success ||
    policy.organization_id !== order.organization_id
  )
    deny('Order or active policy unavailable');
  else if (alreadyExecuted) deny('Operation already executed');
  else if (proposal.tool === 'draft_refund') {
    const amount = proposal.amountMinor ?? order.total_minor;
    const delivered = order.delivery_date ? Date.parse(order.delivery_date) : NaN;
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > order.total_minor)
      deny('Amount exceeds eligible order value');
    else if (order.fulfillment_status !== 'delivered' || order.payment_status !== 'paid')
      deny('Only paid delivered orders are eligible');
    else if (
      !Number.isFinite(delivered) ||
      delivered > now.getTime() ||
      now.getTime() - delivered > rules.data.refundWindowDays * 86400000
    )
      deny('Outside the refund window');
    else if (
      amount > rules.data.autoRefundLimitMinor ||
      (proposal.damaged && rules.data.damagedRequiresReview)
    )
      review('Refund requires administrator review');
  } else if (proposal.tool === 'cancel_order') {
    if (order.fulfillment_status === 'cancelled') deny('Order already cancelled');
    else if (['processing', 'shipped', 'delivered'].includes(order.fulfillment_status)) {
      if (rules.data.shippedCancellation === 'review')
        review('Fulfillment has started; review required');
      else deny('Fulfillment has already started');
    } else if (rules.data.cancellationRequiresApproval) review('Cancellation requires approval');
  } else deny('Unknown action');
  return {
    decision,
    reason,
    policyIds: policy ? [policy.id] : [],
    policyVersions: policy ? [policy.version] : [],
    evaluatedAt: now.toISOString(),
    evidence: order ? [order.id] : [],
    risk: (decision as PolicyResult['decision']) === 'REQUIRE_HUMAN_APPROVAL' ? 'high' : 'low',
  };
}
