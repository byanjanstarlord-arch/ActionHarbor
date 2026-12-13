'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Plus, Search } from 'lucide-react';
import { formatMoney } from '@actionharbor/shared';
import { useData } from '@/hooks/use-data';
import { date, label, shortId, type Row } from '@/lib/api';
import { useSession } from '@/providers/session';
import { Badge, Button, Empty, ErrorNotice, Loading, Modal, PageHeader } from './ui';
import { RecordForm, type Resource } from './record-form';
import { RecordDetail } from './record-detail';
const config: Record<
  Resource,
  {
    title: string;
    description: string;
    columns: { label: string; key: string; type?: 'money' | 'date' | 'badge' | 'id' }[];
  }
> = {
  orders: {
    title: 'Orders',
    description: 'Commerce records with a clear view of payment and fulfillment.',
    columns: [
      { label: 'Order', key: 'order_number' },
      { label: 'Customer', key: 'customer_id', type: 'id' },
      { label: 'Total', key: 'total_minor', type: 'money' },
      { label: 'Payment', key: 'payment_status', type: 'badge' },
      { label: 'Fulfillment', key: 'fulfillment_status', type: 'badge' },
      { label: 'Created', key: 'created_at', type: 'date' },
    ],
  },
  customers: {
    title: 'Customers',
    description: 'The people behind every request. Scoped to your workspace.',
    columns: [
      { label: 'Customer', key: 'name' },
      { label: 'Email', key: 'email' },
      { label: 'Phone', key: 'phone' },
      { label: 'Joined', key: 'created_at', type: 'date' },
    ],
  },
  tickets: {
    title: 'Support tickets',
    description: 'Track the work that needs a human touch.',
    columns: [
      { label: 'Subject', key: 'subject' },
      { label: 'Priority', key: 'priority', type: 'badge' },
      { label: 'Category', key: 'category' },
      { label: 'Status', key: 'status', type: 'badge' },
      { label: 'Created', key: 'created_at', type: 'date' },
    ],
  },
  refunds: {
    title: 'Refund requests',
    description: 'From eligibility to approval to simulated execution, every step recorded.',
    columns: [
      { label: 'Request', key: 'id', type: 'id' },
      { label: 'Order', key: 'order_id', type: 'id' },
      { label: 'Amount', key: 'requested_minor', type: 'money' },
      { label: 'Status', key: 'status', type: 'badge' },
      { label: 'Created', key: 'created_at', type: 'date' },
    ],
  },
  cancellations: {
    title: 'Cancellation requests',
    description: 'Check fulfillment conditions before changing an order.',
    columns: [
      { label: 'Request', key: 'id', type: 'id' },
      { label: 'Order', key: 'order_id', type: 'id' },
      { label: 'Status', key: 'status', type: 'badge' },
      { label: 'Created', key: 'created_at', type: 'date' },
    ],
  },
  approvals: {
    title: 'Your judgment. At the right moment.',
    description: 'Inspect the evidence, review the exact proposal, and make a recorded decision.',
    columns: [
      { label: 'Approval', key: 'id', type: 'id' },
      { label: 'Action', key: 'action_type' },
      { label: 'Status', key: 'status', type: 'badge' },
      { label: 'Requested', key: 'created_at', type: 'date' },
      { label: 'Decision', key: 'decided_at', type: 'date' },
    ],
  },
};
export function Records({ kind }: { kind: Resource }) {
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [create, setCreate] = useState(false);
  const [selected, setSelected] = useState<Row | null>(null);
  const { active } = useSession();
  const query = useData<Row[]>(
    `/${kind}?limit=25&page=${page}${filter ? '&status=' + encodeURIComponent(filter) : ''}`,
    kind === 'approvals' ? 5000 : 0,
  );
  const c = config[kind];
  const visible =
    query.data?.filter((r) =>
      Object.values(r).some(
        (v) => typeof v === 'string' && v.toLowerCase().includes(search.toLowerCase()),
      ),
    ) ?? [];
  const canCreate =
    ['tickets', 'refunds', 'cancellations'].includes(kind) ||
    (kind === 'customers' && ['org_admin', 'platform_owner'].includes(active?.role ?? ''));
  return (
    <>
      <PageHeader
        eyebrow={kind === 'approvals' ? 'HUMAN APPROVAL QUEUE' : 'CUSTOMER OPERATIONS'}
        title={c.title}
        description={c.description}
        actions={
          canCreate ? (
            <Button onClick={() => setCreate(true)}>
              <Plus size={17} />
              {kind === 'customers'
                ? 'Add customer'
                : kind === 'tickets'
                  ? 'Create ticket'
                  : 'New request'}
            </Button>
          ) : undefined
        }
      />
      {['refunds', 'cancellations'].includes(kind) && (
        <div className="info-banner">
          All commerce operations run in a simulated environment. No real payments are processed.
        </div>
      )}
      <section className="panel records-panel">
        <div className="table-toolbar">
          <label className="search-field">
            <Search size={17} />
            <input
              aria-label="Search current page"
              placeholder="Search this page…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <div>
            {['approvals', 'tickets', 'refunds', 'cancellations'].includes(kind) && (
              <select
                aria-label="Filter status"
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value);
                  setPage(0);
                }}
              >
                <option value="">All statuses</option>
                {(kind === 'approvals'
                  ? ['pending', 'approved', 'rejected']
                  : kind === 'tickets'
                    ? ['open', 'in_progress', 'resolved']
                    : ['eligible', 'pending_approval', 'executed', 'denied', 'rejected']
                ).map((s) => (
                  <option key={s} value={s}>
                    {label(s)}
                  </option>
                ))}
              </select>
            )}
            <Button variant="ghost" onClick={() => void query.refresh()}>
              Refresh
            </Button>
          </div>
        </div>
        {query.error && <ErrorNotice message={query.error} retry={() => void query.refresh()} />}{' '}
        {query.loading ? (
          <Loading />
        ) : visible.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  {c.columns.map((col) => (
                    <th key={col.key}>{col.label}</th>
                  ))}
                  <th>
                    <span className="sr-only">Details</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr key={String(r.id)}>
                    {c.columns.map((col, i) => (
                      <td key={col.key}>
                        {col.type === 'badge' ? (
                          <Badge>{label(r[col.key])}</Badge>
                        ) : col.type === 'money' ? (
                          formatMoney(Number(r[col.key]), String(r.currency ?? 'INR'))
                        ) : col.type === 'date' ? (
                          date(r[col.key])
                        ) : col.type === 'id' ? (
                          <span className="mono">{shortId(r[col.key])}</span>
                        ) : i === 0 ? (
                          <button className="row-title" onClick={() => setSelected(r)}>
                            {label(r[col.key])}
                          </button>
                        ) : (
                          label(r[col.key])
                        )}
                      </td>
                    ))}
                    <td>
                      <button
                        aria-label={`Inspect ${kind} ${r.order_number ?? shortId(r.id)}`}
                        className="table-action"
                        onClick={() => setSelected(r)}
                      >
                        <ArrowUpRight size={17} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title={search ? 'No matches on this page' : `No ${kind} yet`}
            description={
              kind === 'approvals'
                ? 'High-risk proposals appear here when policy requires your review.'
                : 'Records appear here when your workspace creates them.'
            }
          />
        )}
        <div className="table-pagination">
          <span>
            Page {page + 1} · {visible.length} records shown
          </span>
          <div>
            <Button variant="ghost" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
              <ArrowLeft size={15} />
              Previous
            </Button>
            <Button
              variant="ghost"
              disabled={(query.data?.length ?? 0) < 25}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
              <ArrowRight size={15} />
            </Button>
          </div>
        </div>
      </section>
      {selected && (
        <Modal
          title={
            kind === 'approvals' ? 'Review proposed action' : `${c.title} · ${shortId(selected.id)}`
          }
          onClose={() => setSelected(null)}
        >
          <RecordDetail
            kind={kind}
            record={selected}
            onChange={() => {
              setSelected(null);
              void query.refresh();
            }}
          />
          {['orders', 'customers'].includes(kind) && (
            <Link className="detail-page-link" href={`/${kind}/${selected.id}`}>
              Open full record
              <ArrowUpRight size={15} />
            </Link>
          )}
        </Modal>
      )}
      {create && (
        <Modal
          title={
            kind === 'customers'
              ? 'Add a customer'
              : kind === 'tickets'
                ? 'Create a support ticket'
                : 'Submit a request'
          }
          onClose={() => setCreate(false)}
        >
          <RecordForm
            kind={kind}
            onDone={() => {
              setCreate(false);
              void query.refresh();
            }}
          />
        </Modal>
      )}
    </>
  );
}
