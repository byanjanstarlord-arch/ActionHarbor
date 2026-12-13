'use client';
import { useRef, useState } from 'react';
import { post, type Row } from '@/lib/api';
import { useData } from '@/hooks/use-data';
import { useSession } from '@/providers/session';
import { Button, ErrorNotice, Field, useToast } from './ui';
export type Resource =
  'orders' | 'customers' | 'tickets' | 'refunds' | 'cancellations' | 'approvals';
function minorUnits(value: string) {
  if (!/^\d+(\.\d{1,2})?$/.test(value))
    throw new Error('Enter a valid rupee amount with up to two decimal places.');
  const [whole, fraction = ''] = value.split('.');
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(amount) || amount <= 0)
    throw new Error('Enter a valid positive amount.');
  return amount;
}
export function RecordForm({
  kind,
  order,
  onDone,
}: {
  kind: Resource;
  order?: Row;
  onDone: () => void;
}) {
  const auth = useSession();
  const customer = auth.active?.role === 'customer';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const requestId = useRef<string | null>(null);
  const notify = useToast();
  const customers = useData<Row[]>(
    !customer && ['tickets', 'refunds', 'cancellations'].includes(kind) ? '/customers' : null,
  );
  const orders = useData<Row[]>(
    !order && ['refunds', 'cancellations'].includes(kind) ? '/orders' : null,
  );
  return (
    <form
      className="form-stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        setBusy(true);
        setError('');
        requestId.current ??= crypto.randomUUID();
        try {
          if (kind === 'customers')
            await post('/customers', {
              name: form.get('name'),
              email: form.get('email'),
              phone: form.get('phone') || undefined,
            });
          else if (kind === 'tickets')
            await post('/tickets', {
              customerId: customer ? undefined : form.get('customerId'),
              subject: form.get('subject'),
              description: form.get('description'),
              category: form.get('category'),
              priority: form.get('priority'),
            });
          else if (kind === 'refunds')
            await post('/refunds', {
              orderId: order?.id ?? form.get('orderId'),
              amountMinor: minorUnits(String(form.get('amount'))),
              reason: form.get('reason'),
              damaged: form.get('damaged') === 'on',
              requestId: requestId.current,
            });
          else if (kind === 'cancellations')
            await post('/cancellations', {
              orderId: order?.id ?? form.get('orderId'),
              reason: form.get('reason'),
              requestId: requestId.current,
            });
          notify(
            kind === 'refunds' || kind === 'cancellations'
              ? 'Request saved. Follow its progress in execution traces.'
              : 'Record saved.',
          );
          onDone();
        } catch (e) {
          setError(e instanceof Error ? e.message : 'Could not save this request.');
        } finally {
          setBusy(false);
        }
      }}
    >
      {kind === 'customers' ? (
        <>
          <Field label="Customer name">
            <input name="name" required minLength={2} maxLength={100} />
          </Field>
          <Field label="Email">
            <input name="email" type="email" required />
          </Field>
          <Field label="Phone (optional)">
            <input name="phone" type="tel" maxLength={30} />
          </Field>
        </>
      ) : kind === 'tickets' ? (
        <>
          {!customer && (
            <Field label="Customer">
              <select name="customerId" required>
                <option value="">Select customer</option>
                {customers.data?.map((c) => (
                  <option key={String(c.id)} value={String(c.id)}>
                    {String(c.name)}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Subject">
            <input name="subject" required minLength={3} maxLength={180} />
          </Field>
          <Field label="Description">
            <textarea name="description" required minLength={3} maxLength={6000} rows={4} />
          </Field>
          <div className="form-grid">
            <Field label="Category">
              <select name="category">
                {['general', 'delivery', 'refund', 'cancellation'].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </Field>
            <Field label="Priority">
              <select name="priority">
                {['normal', 'low', 'high', 'urgent'].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </Field>
          </div>
        </>
      ) : (
        <>
          {order ? (
            <div className="form-context">
              Order <strong>{String(order.order_number)}</strong>
            </div>
          ) : (
            <Field label="Order">
              <select name="orderId" required>
                <option value="">Select order</option>
                {orders.data?.map((o) => (
                  <option key={String(o.id)} value={String(o.id)}>
                    {String(o.order_number)} · {String(o.fulfillment_status)}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {kind === 'refunds' && (
            <>
              <Field
                label="Requested amount (₹)"
                hint="Mock payment system. No bank transaction will occur."
              >
                <input
                  name="amount"
                  inputMode="decimal"
                  required
                  pattern="[0-9]+(\.[0-9]{1,2})?"
                  defaultValue={order ? String(Number(order.total_minor) / 100) : undefined}
                />
              </Field>
              <label className="checkbox-field">
                <input type="checkbox" name="damaged" />
                The product arrived damaged
              </label>
            </>
          )}
          <Field label="Reason">
            <textarea name="reason" required minLength={3} maxLength={2000} rows={4} />
          </Field>
          <p className="form-hint">
            Eligibility is evaluated on the server. Requests may require administrator approval.
          </p>
        </>
      )}
      {(error || customers.error || orders.error) && (
        <ErrorNotice message={error || customers.error || orders.error} />
      )}
      <Button busy={busy}>
        {' '}
        {kind === 'refunds' || kind === 'cancellations' ? 'Submit request' : 'Save record'}
      </Button>
    </form>
  );
}
