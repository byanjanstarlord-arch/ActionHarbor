'use client';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCheck,
  Clock3,
  MessagesSquare,
  RotateCcw,
  ShieldCheck,
  Workflow,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useData } from '@/hooks/use-data';
import { date, type Row } from '@/lib/api';
import { Badge, Empty, ErrorNotice, Loading, PageHeader } from './ui';
import { useSession } from '@/providers/session';
interface Metrics {
  conversations: number;
  activeConversations: number;
  pendingTickets: number;
  pendingApprovals: number | null;
  refundRequests: number;
  successfulOperations: number;
  totalRuns: number;
  successfulRuns: number;
  failedRuns: number;
  pendingRuns: number;
  escalations: number;
  completionRate: number | null;
  escalationRate: number | null;
  averageDurationMs: number | null;
  p95DurationMs: number | null;
  approvalRate: number | null;
  averageApprovalWaitMs: number | null;
  volume: { day: string; runs: number; resolved: number }[];
  toolUsage: { tool_name: string; calls: number; failures: number }[];
}
const duration = (n: number | null) =>
  n === null ? 'Not measured' : n < 1000 ? `${n} ms` : `${(n / 1000).toFixed(1)} s`;
export function Dashboard({
  kind = 'overview',
}: {
  kind?: 'overview' | 'analytics' | 'agent' | 'portal';
}) {
  const { active } = useSession();
  const customer = active?.role === 'customer';
  const query = useData<Metrics>('/dashboard/overview', 10000);
  const runs = useData<Row[]>('/agent/runs?limit=5', 10000);
  const m = query.data;
  const isAgent = kind === 'agent';
  return (
    <>
      <PageHeader
        eyebrow={
          customer
            ? 'YOUR CUSTOMER WORKSPACE'
            : isAgent
              ? 'AGENT INTELLIGENCE'
              : 'WORKSPACE OVERVIEW'
        }
        title={
          customer
            ? 'Welcome to your harbor.'
            : isAgent
              ? 'Intelligence, in full view.'
              : kind === 'analytics'
                ? 'Operational analytics'
                : 'A clear view of every request.'
        }
        description={
          customer
            ? 'Your orders, requests, and support history, together.'
            : isAgent
              ? 'Inspect what your agent does, why policy permits it, and where it needs you.'
              : 'Keep work moving. Know what needs a human decision.'
        }
        actions={
          <Link className="button primary" href={customer ? '/conversations' : '/approvals'}>
            {customer ? 'Get support' : 'Review approvals'}
            <ArrowUpRight size={17} />
          </Link>
        }
      />
      <div className="data-source">
        <span className="status-dot" />
        Live workspace records <span>Updated every 10 seconds</span>
      </div>
      {query.error && <ErrorNotice message={query.error} retry={() => void query.refresh()} />}{' '}
      {query.loading ? (
        <Loading />
      ) : (
        m && (
          <>
            <div className="metric-grid">
              {(isAgent
                ? [
                    {
                      label: 'Agent runs',
                      value: m.totalRuns,
                      icon: Workflow,
                      note: 'Persisted executions',
                    },
                    {
                      label: 'Completed runs',
                      value: m.successfulRuns,
                      icon: CheckCheck,
                      note: 'Reached completion',
                    },
                    {
                      label: 'Pending runs',
                      value: m.pendingRuns,
                      icon: Clock3,
                      note: 'Including human review',
                    },
                    {
                      label: 'Human escalations',
                      value: m.escalations,
                      icon: MessagesSquare,
                      note: 'Routed to support',
                    },
                  ]
                : [
                    {
                      label: 'Conversations',
                      value: m.conversations,
                      icon: MessagesSquare,
                      note: `${m.activeConversations} currently active`,
                    },
                    {
                      label: 'Open tickets',
                      value: m.pendingTickets,
                      icon: Workflow,
                      note: 'Awaiting resolution',
                    },
                    {
                      label: customer ? 'Refund requests' : 'Pending approvals',
                      value: customer ? m.refundRequests : m.pendingApprovals,
                      icon: ShieldCheck,
                      note: customer
                        ? 'Your recorded requests'
                        : 'Your judgment makes the difference',
                    },
                    {
                      label: 'Completed operations',
                      value: m.successfulOperations,
                      icon: CheckCheck,
                      note: 'Simulated commerce actions',
                    },
                  ]
              ).map(({ label, value, icon: Icon, note }) => (
                <article className="metric-card" key={label}>
                  <div>
                    <span>{label}</span>
                    <Icon size={18} />
                  </div>
                  <strong>{value ?? '—'}</strong>
                  <p>{note}</p>
                </article>
              ))}
            </div>
            <div className="dashboard-middle">
              <section className="panel chart-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Request activity</h2>
                    <p>Agent runs and completed workflows · Last 7 days</p>
                  </div>
                  <span className="chart-legend">
                    <i />
                    All requests <i />
                    Completed
                  </span>
                </div>
                {m.volume.some((d) => Number(d.runs) > 0) ? (
                  <div
                    className="chart"
                    role="img"
                    aria-label="Agent runs and completed workflows over the last seven days"
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={m.volume}
                        margin={{ top: 15, right: 12, left: -20, bottom: 0 }}
                      >
                        <CartesianGrid vertical={false} stroke="#E9DFD7" strokeDasharray="3 5" />
                        <XAxis
                          dataKey="day"
                          tickFormatter={(d) =>
                            new Date(String(d)).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                            })
                          }
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 11, fill: '#786C74' }}
                        />
                        <YAxis
                          allowDecimals={false}
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 11, fill: '#786C74' }}
                        />
                        <Tooltip
                          contentStyle={{
                            border: '1px solid #E9DFD7',
                            borderRadius: 12,
                            fontSize: 12,
                          }}
                        />
                        <Area
                          dataKey="runs"
                          name="All requests"
                          type="monotone"
                          stroke="#381932"
                          fill="#381932"
                          fillOpacity={0.07}
                          strokeWidth={2}
                        />
                        <Area
                          dataKey="resolved"
                          name="Completed"
                          type="monotone"
                          stroke="#EC5E27"
                          fill="#EC5E27"
                          fillOpacity={0.08}
                          strokeWidth={2}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <Empty
                    title="Your activity starts with a request"
                    description="Start a support conversation to see real workflow activity."
                    action={
                      <Link href="/conversations" className="text-link">
                        Open conversations
                        <ArrowRight size={16} />
                      </Link>
                    }
                  />
                )}
              </section>
              <section className="control-summary">
                <div className="control-summary-icon">
                  <ShieldCheck size={25} />
                </div>
                <div className="eyebrow">CONTROL IS BUILT IN</div>
                <h2>
                  {customer
                    ? 'Your requests. Clear progress.'
                    : 'The right actions. Within your rules.'}
                </h2>
                <p>
                  {customer
                    ? 'Track the status of your support requests and simulated commerce operations.'
                    : 'Every sensitive operation is checked against current policy before execution.'}
                </p>
                <div>
                  <span>Task completion</span>
                  <strong>
                    {m.completionRate === null ? 'Not measured' : `${m.completionRate}%`}
                  </strong>
                </div>
                <div>
                  <span>Escalation rate</span>
                  <strong>
                    {m.escalationRate === null ? 'Not measured' : `${m.escalationRate}%`}
                  </strong>
                </div>
                <Link href={customer ? '/refunds' : '/policies'}>
                  {customer ? 'Track requests' : 'Manage policies'}
                  <ArrowUpRight size={17} />
                </Link>
              </section>
            </div>
            <div className="dashboard-bottom">
              <section className="panel recent-runs">
                <div className="panel-heading">
                  <div>
                    <h2>Recent workflows</h2>
                    <p>From customer request to recorded outcome</p>
                  </div>
                  <Link className="text-link" href={customer ? '/conversations' : '/agent/traces'}>
                    View all
                    <ArrowRight size={15} />
                  </Link>
                </div>
                {runs.error ? (
                  <ErrorNotice message={runs.error} />
                ) : runs.data?.length ? (
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Workflow</th>
                          <th>State</th>
                          <th>Started</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {runs.data.map((r) => (
                          <tr key={String(r.id)}>
                            <td>
                              <strong className="mono">{String(r.id).slice(0, 8)}</strong>
                              <small>{String(r.current_node).replaceAll('_', ' ')}</small>
                            </td>
                            <td>
                              <Badge>{String(r.status)}</Badge>
                            </td>
                            <td>{date(r.started_at)}</td>
                            <td>
                              <Link
                                aria-label="Inspect workflow"
                                href={
                                  customer
                                    ? `/conversations?id=${r.conversation_id}`
                                    : `/agent/traces?id=${r.id}`
                                }
                              >
                                <ArrowUpRight size={17} />
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <Empty
                    title="No workflows yet"
                    description="Persisted runs will appear as requests are processed."
                  />
                )}
              </section>
              <section className="panel performance-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Resolution signals</h2>
                    <p>Calculated from completed records</p>
                  </div>
                  <RotateCcw size={18} />
                </div>
                <dl>
                  <div>
                    <dt>Average completion time</dt>
                    <dd>{duration(m.averageDurationMs)}</dd>
                  </div>
                  <div>
                    <dt>P95 completion time</dt>
                    <dd>{duration(m.p95DurationMs)}</dd>
                  </div>
                  <div>
                    <dt>Failed workflows</dt>
                    <dd>{m.failedRuns}</dd>
                  </div>
                  <div>
                    <dt>Simulated refund requests</dt>
                    <dd>{m.refundRequests}</dd>
                  </div>
                </dl>
                <p className="metric-note">
                  Rates use all recorded runs. No activity means no measured rate.
                </p>
              </section>
            </div>
            {(kind === 'analytics' || isAgent) && (
              <div className="analytics-extra">
                <section className="panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Tool usage</h2>
                      <p>Recorded tool events, including failures</p>
                    </div>
                  </div>
                  {m.toolUsage.length ? (
                    <div className="chart">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={m.toolUsage}>
                          <CartesianGrid vertical={false} stroke="#E9DFD7" />
                          <XAxis dataKey="tool_name" tick={{ fontSize: 10 }} />
                          <YAxis allowDecimals={false} />
                          <Tooltip />
                          <Bar dataKey="calls" fill="#381932" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="failures" fill="#EC5E27" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <Empty title="No tool events yet" />
                  )}
                </section>
                <section className="panel performance-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Evaluation coverage</h2>
                      <p>Measured results only</p>
                    </div>
                  </div>
                  <dl>
                    <div>
                      <dt>Tool-selection accuracy</dt>
                      <dd>Not measured</dd>
                    </div>
                    <div>
                      <dt>Unauthorized-action rate</dt>
                      <dd>Not measured</dd>
                    </div>
                    <div>
                      <dt>Escalation precision</dt>
                      <dd>Not measured</dd>
                    </div>
                    <div>
                      <dt>Approval rate</dt>
                      <dd>{m.approvalRate === null ? 'Not measured' : `${m.approvalRate}%`}</dd>
                    </div>
                  </dl>
                  <Link className="text-link" href="/agent/evaluations">
                    Inspect evaluation results
                    <ArrowRight size={16} />
                  </Link>
                </section>
              </div>
            )}
          </>
        )
      )}
    </>
  );
}
