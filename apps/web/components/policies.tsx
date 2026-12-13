'use client';
import { useState } from 'react';
import { Plus, ShieldCheck } from 'lucide-react';
import { defaultRules, formatMoney, policyRulesSchema } from '@actionharbor/shared';
import { useData } from '@/hooks/use-data';
import { date, post, type Row } from '@/lib/api';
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
export function Policies() {
  const query = useData<Row[]>('/policies');
  const [edit, setEdit] = useState<Row | null | undefined>(undefined);
  const [history, setHistory] = useState<string | null>(null);
  const versions = useData<Row[]>(history ? `/policies/${history}/versions` : null);
  const { active } = useSession();
  const admin = ['org_admin', 'platform_owner'].includes(active?.role ?? '');
  return (
    <>
      <PageHeader
        eyebrow="DETERMINISTIC BUSINESS RULES"
        title="Your policies set the boundaries."
        description="Trusted, structured rules. Validated, versioned, and enforced outside the model."
        actions={
          admin ? (
            <Button onClick={() => setEdit(null)}>
              <Plus size={17} />
              Create policy
            </Button>
          ) : undefined
        }
      />
      <div className="info-banner">
        <ShieldCheck size={18} />
        Policy changes can invalidate existing approvals. The backend checks policy versions again
        before execution.
      </div>
      {query.error && <ErrorNotice message={query.error} />}{' '}
      {query.loading ? (
        <Loading />
      ) : query.data?.length ? (
        <div className="policy-list">
          {query.data.map((p) => {
            const rules = policyRulesSchema.parse(p.rules);
            return (
              <article className="panel policy-card" key={String(p.id)}>
                <header>
                  <div className="policy-icon">
                    <ShieldCheck />
                  </div>
                  <div>
                    <h2>{String(p.name)}</h2>
                    <p>
                      Version {String(p.version)} · Updated {date(p.updated_at)}
                    </p>
                  </div>
                  <Badge>{p.active ? 'active' : 'inactive'}</Badge>
                </header>
                <dl>
                  <div>
                    <dt>Refund window</dt>
                    <dd>{rules.refundWindowDays} days after delivery</dd>
                  </div>
                  <div>
                    <dt>Automatic refund limit</dt>
                    <dd>{formatMoney(rules.autoRefundLimitMinor)}</dd>
                  </div>
                  <div>
                    <dt>Damaged-product review</dt>
                    <dd>
                      {rules.damagedRequiresReview ? 'Required' : 'Standard eligibility checks'}
                    </dd>
                  </div>
                  <div>
                    <dt>Fulfillment cancellation</dt>
                    <dd>
                      {rules.shippedCancellation === 'review'
                        ? 'Human review'
                        : 'Denied after fulfillment starts'}
                    </dd>
                  </div>
                  <div>
                    <dt>Cancellation approval</dt>
                    <dd>
                      {rules.cancellationRequiresApproval ? 'Required' : 'Automatic when eligible'}
                    </dd>
                  </div>
                </dl>
                <footer>
                  {admin && (
                    <Button variant="secondary" onClick={() => setEdit(p)}>
                      Edit policy
                    </Button>
                  )}
                  <Button variant="ghost" onClick={() => setHistory(String(p.id))}>
                    Version history
                  </Button>
                </footer>
              </article>
            );
          })}
        </div>
      ) : (
        <Empty
          title="No policies configured"
          description="Sensitive operations are denied until an active policy exists."
        />
      )}
      {edit !== undefined && (
        <Modal
          title={edit ? 'Edit business policy' : 'Create business policy'}
          onClose={() => setEdit(undefined)}
        >
          <PolicyForm
            record={edit}
            onDone={() => {
              setEdit(undefined);
              void query.refresh();
            }}
          />
        </Modal>
      )}
      {history && (
        <Modal title="Recorded policy versions" onClose={() => setHistory(null)}>
          {versions.error ? (
            <ErrorNotice message={versions.error} />
          ) : versions.loading ? (
            <Loading />
          ) : versions.data?.length ? (
            versions.data.map((v) => (
              <div className="version-record" key={String(v.id)}>
                <h3>
                  Version {String(v.version)} · {String(v.name)}
                </h3>
                <small>{date(v.created_at)}</small>
                <pre>{JSON.stringify(v.rules, null, 2)}</pre>
              </div>
            ))
          ) : (
            <Empty
              title="No saved edits yet"
              description="The initial onboarding policy is available on the policy card. Saved edits create version records."
            />
          )}
        </Modal>
      )}
    </>
  );
}
function PolicyForm({ record, onDone }: { record: Row | null; onDone: () => void }) {
  const rules = record ? policyRulesSchema.parse(record.rules) : defaultRules;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const toast = useToast();
  return (
    <form
      className="form-stack"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        const f = new FormData(e.currentTarget);
        try {
          const body = {
            name: f.get('name'),
            active: f.get('active') === 'on',
            expectedVersion: record ? Number(record.version) : 0,
            rules: policyRulesSchema.parse({
              refundWindowDays: Number(f.get('days')),
              autoRefundLimitMinor: Number(f.get('limit')) * 100,
              damagedRequiresReview: f.get('damaged') === 'on',
              shippedCancellation: f.get('shipped'),
              cancellationRequiresApproval: f.get('cancelApproval') === 'on',
            }),
          };
          await post(
            record ? `/policies/${record.id}` : '/policies',
            body,
            record ? 'PATCH' : 'POST',
          );
          toast('Policy saved and audited.');
          onDone();
        } catch (e) {
          setError(e instanceof Error ? e.message : 'Could not save policy.');
        } finally {
          setBusy(false);
        }
      }}
    >
      <Field label="Policy name">
        <input
          name="name"
          defaultValue={String(record?.name ?? 'Standard commerce policy')}
          minLength={3}
          maxLength={100}
          required
        />
      </Field>
      <div className="form-grid">
        <Field label="Refund window (days)">
          <input
            name="days"
            type="number"
            min={1}
            max={365}
            step={1}
            defaultValue={rules.refundWindowDays}
            required
          />
        </Field>
        <Field
          label="Automatic refund limit (₹)"
          hint="Whole rupees; higher values require review."
        >
          <input
            name="limit"
            type="number"
            min={0}
            max={100000000}
            step={1}
            defaultValue={rules.autoRefundLimitMinor / 100}
            required
          />
        </Field>
      </div>
      <Field label="Cancellation after fulfillment starts">
        <select name="shipped" defaultValue={rules.shippedCancellation}>
          <option value="deny">Deny</option>
          <option value="review">Require human review</option>
        </select>
      </Field>
      <label className="checkbox-field">
        <input name="damaged" type="checkbox" defaultChecked={rules.damagedRequiresReview} />
        Require review for damaged products
      </label>
      <label className="checkbox-field">
        <input
          name="cancelApproval"
          type="checkbox"
          defaultChecked={rules.cancellationRequiresApproval}
        />
        Require approval for all cancellations
      </label>
      <label className="checkbox-field">
        <input
          name="active"
          type="checkbox"
          defaultChecked={record ? Boolean(record.active) : true}
        />
        Activate this policy (replaces the current active policy)
      </label>
      {error && <ErrorNotice message={error} />}
      <Button busy={busy}>Save policy version</Button>
    </form>
  );
}
