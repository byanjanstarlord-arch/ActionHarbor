'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight, Check, X } from 'lucide-react';
import { formatMoney } from '@actionharbor/shared';
import { useData } from '@/hooks/use-data';
import { date, label, post, type Row } from '@/lib/api';
import { useSession } from '@/providers/session';
import {
  Badge,
  Button,
  Empty,
  ErrorNotice,
  Field,
  Loading,
  Modal,
  PageHeader,
  useToast,
} from './ui';
import { RecordForm, type Resource } from './record-form';

export function RecordDetail({
  kind,
  record,
  onChange,
}: {
  kind: Resource;
  record: Row;
  onChange: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [action, setAction] = useState<'refunds' | 'cancellations' | null>(null);
  const [notes, setNotes] = useState(String(record.resolution_notes ?? ''));
  const [status, setStatus] = useState(String(record.status ?? 'open'));
  const { active } = useSession();
  const toast = useToast();
  const policy = record.policy_result as Row | undefined;
  const keys =
    kind === 'orders'
      ? [
          'order_number',
          'total_minor',
          'currency',
          'payment_status',
          'fulfillment_status',
          'delivery_date',
          'tracking_reference',
        ]
      : kind === 'customers'
        ? ['name', 'email', 'phone', 'created_at']
        : kind === 'tickets'
          ? [
              'subject',
              'description',
              'category',
              'priority',
              'status',
              'assigned_to',
              'created_at',
            ]
          : [
              'id',
              'action_type',
              'requested_minor',
              'status',
              'reason',
              'created_at',
              'approver_id',
              'decided_at',
              'decision_reason',
            ];
  return (
    <div className="detail-content">
      {error && <ErrorNotice message={error} />}
      <dl className="detail-grid">
        {keys
          .filter((k) => record[k] !== null && record[k] !== undefined)
          .map((k) => (
            <div key={k}>
              <dt>{label(k).replace('minor', '(₹)')}</dt>
              <dd>
                {k.endsWith('_minor') ? (
                  formatMoney(Number(record[k]))
                ) : k.endsWith('_at') || k === 'delivery_date' ? (
                  date(record[k])
                ) : k === 'status' ? (
                  <Badge>{label(record[k])}</Badge>
                ) : (
                  label(record[k])
                )}
              </dd>
            </div>
          ))}
      </dl>
      {kind === 'approvals' && <ApprovalEvidence record={record} />}
      {policy && (
        <div className="policy-result">
          <h3>Deterministic policy result</h3>
          <Badge>{String(policy.decision)}</Badge>
          <p>{String(policy.reason)}</p>
          <small>
            Policy version {String((policy.policyVersions as number[])?.join(', '))} · Evaluated{' '}
            {date(policy.evaluatedAt)}
          </small>
        </div>
      )}
      {Boolean(record.workflow_id) && active?.role !== 'customer' && (
        <Link className="text-link" href={`/agent/traces?id=${record.workflow_id}`}>
          Inspect workflow
          <ArrowUpRight size={16} />
        </Link>
      )}
      {kind === 'orders' && (
        <div className="detail-actions">
          <Button onClick={() => setAction('refunds')}>Request simulated refund</Button>
          <Button variant="secondary" onClick={() => setAction('cancellations')}>
            Request cancellation
          </Button>
        </div>
      )}
      {kind === 'approvals' && record.status === 'pending' && (
        <ApprovalDecision record={record} onChange={onChange} />
      )}
      {kind === 'tickets' && active?.role !== 'customer' && (
        <form
          className="form-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              await post(
                `/tickets/${record.id}`,
                { status, resolutionNotes: notes, assignedTo: record.assigned_to ?? null },
                'PATCH',
              );
              toast('Ticket updated.');
              onChange();
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Update failed.');
            } finally {
              setBusy(false);
            }
          }}
        >
          <Field label="Status">
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              {['open', 'in_progress', 'resolved'].map((s) => (
                <option key={s} value={s}>
                  {label(s)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Resolution notes">
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={6000} />
          </Field>
          <Button busy={busy}>Save ticket</Button>
        </form>
      )}
      {action && (
        <Modal
          title={action === 'refunds' ? 'Request a simulated refund' : 'Request cancellation'}
          onClose={() => setAction(null)}
        >
          <RecordForm
            kind={action}
            order={record}
            onDone={() => {
              setAction(null);
              onChange();
            }}
          />
        </Modal>
      )}
    </div>
  );
}
function ApprovalEvidence({ record }: { record: Row }) {
  const proposal = record.proposed_action as Row;
  const order = useData<Row>(`/orders/${proposal.orderId}`);
  const customer = useData<Row>(`/customers/${proposal.customerId}`);
  return (
    <>
      <div className="evidence-box">
        <h3>Customer and order evidence</h3>
        {order.error || customer.error ? (
          <ErrorNotice message={order.error || customer.error} />
        ) : order.loading || customer.loading ? (
          <Loading />
        ) : (
          <>
            <p>
              {String(customer.data?.name)} · {String(customer.data?.email)}
            </p>
            <p>
              <strong>{String(order.data?.order_number)}</strong> ·{' '}
              {formatMoney(Number(order.data?.total_minor))} ·{' '}
              {String(order.data?.fulfillment_status)}
            </p>
            <p>
              Payment: {label(order.data?.payment_status)} · Recorded delivery:{' '}
              {date(order.data?.delivery_date)}
            </p>
          </>
        )}
      </div>
      <div className="evidence-box">
        <h3>Exact proposed action</h3>
        <dl className="detail-grid">
          {Object.entries(proposal).map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{k === 'amountMinor' ? formatMoney(Number(v)) : String(v)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </>
  );
}
function ApprovalDecision({ record, onChange }: { record: Row; onChange: () => void }) {
  const { active } = useSession();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const toast = useToast();
  if (!['org_admin', 'platform_owner'].includes(active?.role ?? ''))
    return <p className="info-banner">An organization administrator must make this decision.</p>;
  async function decide(decision: 'approve' | 'reject') {
    setBusy(true);
    setError('');
    try {
      await post(`/approvals/${record.id}/${decision}`, { reason });
      toast(
        decision === 'approve'
          ? 'Approval recorded. Execution will recheck the current policy.'
          : 'Rejection recorded. No operation will execute.',
      );
      onChange();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Decision failed.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="approval-decision">
      {error && <ErrorNotice message={error} />}
      <Field
        label="Decision reason"
        hint="The decision and your identity are recorded. Approval triggers a fresh policy check."
      >
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          minLength={3}
          maxLength={2000}
          rows={3}
        />
      </Field>
      <div className="detail-actions">
        <Button
          busy={busy}
          disabled={reason.trim().length < 3}
          onClick={() => void decide('approve')}
        >
          <Check size={16} />
          Approve proposal
        </Button>
        <Button
          variant="danger"
          busy={busy}
          disabled={reason.trim().length < 3}
          onClick={() => void decide('reject')}
        >
          <X size={16} />
          Reject
        </Button>
      </div>
    </div>
  );
}
export function FullRecord({ kind, id }: { kind: 'orders' | 'customers'; id: string }) {
  const query = useData<Row>(`/${kind}/${id}`);
  const history = useData<Record<string, Row[]>>(`/${kind}/${id}/history`);
  return (
    <>
      <PageHeader
        title={kind === 'orders' ? 'Order detail' : 'Customer profile'}
        description="Evidence and operational history within your workspace."
        actions={
          <Link href={`/${kind}`} className="button secondary">
            Back to {kind}
          </Link>
        }
      />
      {query.error ? (
        <ErrorNotice message={query.error} />
      ) : query.loading ? (
        <Loading />
      ) : (
        query.data && (
          <section className="panel full-record">
            <RecordDetail kind={kind} record={query.data} onChange={() => void query.refresh()} />
          </section>
        )
      )}
      {history.error && <ErrorNotice message={history.error} />}
      {history.data &&
        Object.entries(history.data).map(([title, records]) => (
          <section className="panel history-panel" key={title}>
            <div className="panel-heading">
              <h2>{label(title)}</h2>
              <small>Most recent 100 records</small>
            </div>
            {records.length ? (
              <div className="history-list">
                {records.map((r) => (
                  <div key={String(r.id)}>
                    <strong>
                      {label(r.order_number ?? r.subject ?? String(r.id).slice(0, 8))}
                    </strong>
                    <Badge>{label(r.status ?? r.fulfillment_status ?? 'recorded')}</Badge>
                    <span>{date(r.created_at)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <Empty title={`No ${label(title)} recorded`} />
            )}
          </section>
        ))}
    </>
  );
}
