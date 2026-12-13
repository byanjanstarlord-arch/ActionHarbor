'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  FlaskConical,
  GitBranch,
  Play,
  RefreshCw,
  Wrench,
} from 'lucide-react';
import { useData } from '@/hooks/use-data';
import { date, label, post, shortId, type Row } from '@/lib/api';
import { useSession } from '@/providers/session';
import { Badge, Button, Empty, ErrorNotice, Loading, PageHeader, useToast } from './ui';
export function RunExplorer({ mode = 'traces' }: { mode?: 'traces' | 'workflows' | 'failed' }) {
  const runs = useData<Row[]>(
    `/agent/runs?limit=100${mode === 'failed' ? '&status=FAILED' : ''}`,
    5000,
  );
  const [id, setId] = useState('');
  const run = useData<Row>(id ? `/agent/runs/${id}` : null, 3000);
  const events = useData<Row[]>(id ? `/agent/runs/${id}/events` : null, 3000);
  const checkpoint = useData<Row>(id ? `/agent/runs/${id}/checkpoint` : null, 5000);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const { active } = useSession();
  const timeline = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const selected = new URLSearchParams(window.location.search).get('id');
    if (selected) setId(selected);
  }, []);
  useEffect(() => {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const ctx = gsap.context(() => {
        gsap.from('.timeline-event', { y: 8, opacity: 0.4, duration: 0.3, stagger: 0.025 });
      }, timeline);
      return () => ctx.revert();
    }
  }, [id, events.data?.length]);
  return (
    <>
      <PageHeader
        eyebrow="AGENT INTELLIGENCE"
        title={
          mode === 'workflows'
            ? 'Every workflow has a state.'
            : mode === 'failed'
              ? 'Failed executions'
              : 'The story behind every action.'
        }
        description="Operational events, evidence summaries, and durable checkpoints. Private model reasoning is never displayed."
        actions={
          <Link href="/agent/failed" className="button secondary">
            Failed runs
            <ArrowUpRight size={16} />
          </Link>
        }
      />
      <div className="trace-workspace">
        <aside className="panel run-list">
          <div className="panel-heading">
            <h2>Execution history</h2>
            <span>{runs.data?.length ?? 0} runs</span>
          </div>
          {runs.error && <ErrorNotice message={runs.error} />}{' '}
          {runs.loading ? (
            <Loading />
          ) : runs.data?.length ? (
            runs.data.map((r) => (
              <button
                key={String(r.id)}
                className={id === r.id ? 'current' : ''}
                onClick={() => setId(String(r.id))}
              >
                <div>
                  <span className="mono">{shortId(r.id)}</span>
                  <ChevronRight size={15} />
                </div>
                <Badge>{String(r.status)}</Badge>
                <small>{date(r.started_at)}</small>
              </button>
            ))
          ) : (
            <Empty
              title="No executions yet"
              description="Start a customer request to create an observable workflow."
            />
          )}
        </aside>
        <section className="panel trace-panel">
          {!id ? (
            <Empty
              title="Follow an action from start to finish."
              description="Choose a workflow to inspect its recorded events and checkpoint state."
            />
          ) : run.error ? (
            <ErrorNotice message={run.error} />
          ) : run.loading ? (
            <Loading />
          ) : (
            run.data && (
              <>
                <div className="panel-heading">
                  <div>
                    <h2>
                      Workflow <span className="mono">{shortId(id)}</span>
                    </h2>
                    <p>
                      {date(run.data.started_at)} · {label(run.data.provider ?? 'Direct request')} ·{' '}
                      {label(run.data.model ?? 'Policy controlled')}
                    </p>
                  </div>
                  <Badge>{String(run.data.status)}</Badge>
                </div>
                <div className="run-metadata">
                  <span>
                    Current node <strong>{label(run.data.current_node)}</strong>
                  </span>
                  <Link href={`/conversations?id=${run.data.conversation_id}`}>
                    Open conversation
                    <ArrowUpRight size={14} />
                  </Link>
                </div>
                {Boolean(run.data.error_summary) && (
                  <ErrorNotice message={String(run.data.error_summary)} />
                )}
                {error && <ErrorNotice message={error} />}{' '}
                {mode === 'workflows' && (
                  <div className="workflow-map">
                    <h3>
                      <GitBranch size={19} />
                      Durable workflow state
                    </h3>
                    <div>
                      {[
                        'analyze',
                        'context',
                        'plan',
                        'select',
                        'policy',
                        'approval',
                        'execute',
                        'finish',
                      ].map((node) => (
                        <span
                          key={node}
                          className={
                            run.data?.current_node === node
                              ? 'current'
                              : (checkpoint.data?.next as string[])?.includes(node)
                                ? 'pending'
                                : ''
                          }
                        >
                          {node}
                        </span>
                      ))}
                    </div>
                    <p>
                      Next nodes: {(checkpoint.data?.next as string[])?.join(', ') || 'None'} ·{' '}
                      {checkpoint.data?.waiting
                        ? 'Paused for a persisted human decision.'
                        : 'Not waiting on an interrupt.'}
                    </p>
                  </div>
                )}
                <div className="checkpoint-banner">
                  <GitBranch size={17} />
                  <div>
                    <strong>PostgreSQL checkpoint</strong>
                    <span className="mono">
                      {checkpoint.loading
                        ? 'Loading…'
                        : String(checkpoint.data?.checkpoint ?? 'Not checkpointed yet')}
                    </span>
                    <small>
                      {checkpoint.data?.createdAt
                        ? date(checkpoint.data.createdAt)
                        : 'The first graph step creates a checkpoint.'}
                    </small>
                  </div>
                </div>
                {checkpoint.error && <ErrorNotice message={checkpoint.error} />}{' '}
                {events.error && <ErrorNotice message={events.error} />}
                <div className="execution-timeline" ref={timeline}>
                  {events.data?.length ? (
                    events.data.map((event) => (
                      <article className="timeline-event" key={String(event.id)}>
                        <div className="timeline-marker">
                          {event.status === 'failed' ? <span>!</span> : <Check size={13} />}
                        </div>
                        <div>
                          <header>
                            <strong>{label(event.event_type)}</strong>
                            <time>{date(event.created_at)}</time>
                          </header>
                          <p>
                            {label(event.node_name)}
                            {event.tool_name ? ` · ${event.tool_name}` : ''}
                            {event.duration_ms !== null ? ` · ${event.duration_ms} ms` : ''}
                          </p>
                          {Boolean(event.output_summary) && (
                            <details>
                              <summary>Sanitized result summary</summary>
                              <pre>{JSON.stringify(event.output_summary, null, 2)}</pre>
                            </details>
                          )}
                        </div>
                      </article>
                    ))
                  ) : (
                    <Empty title="No events available" />
                  )}
                </div>
                {['org_admin', 'platform_owner'].includes(active?.role ?? '') &&
                  !run.data.completed_at && (
                    <Button
                      variant="secondary"
                      busy={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await post(`/agent/runs/${id}/retry`, {});
                          toast('Recovery requested. Completed operations remain idempotent.');
                        } catch (e) {
                          setError(e instanceof Error ? e.message : 'Retry failed.');
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      <RefreshCw size={16} />
                      Resume from checkpoint
                    </Button>
                  )}
              </>
            )
          )}
        </section>
      </div>
    </>
  );
}
export function ToolRegistry() {
  const query = useData<Row[]>('/agent/tools');
  return (
    <>
      <PageHeader
        eyebrow="AGENT INTELLIGENCE"
        title="A deliberate set of capabilities."
        description="Strict schemas, bounded permissions, and explicit risk. No arbitrary SQL, shell, or code execution."
      />
      {query.error && <ErrorNotice message={query.error} />}{' '}
      {query.loading ? (
        <Loading />
      ) : (
        <div className="tool-grid">
          {query.data?.map((tool) => (
            <article className="panel tool-card" key={String(tool.name)}>
              <header>
                <Wrench size={20} />
                <Badge>{String(tool.risk)} risk</Badge>
              </header>
              <h2 className="mono">{String(tool.name)}</h2>
              <p>{String(tool.description)}</p>
              <dl>
                <dt>Availability</dt>
                <dd>{String(tool.availability)}</dd>
                <dt>Permissions</dt>
                <dd>{String(tool.permission)}</dd>
              </dl>
              <details>
                <summary>Input schema</summary>
                <pre>{JSON.stringify(tool.inputSchema, null, 2)}</pre>
              </details>
              <details>
                <summary>Output contract</summary>
                <pre>{JSON.stringify(tool.outputSchema, null, 2)}</pre>
              </details>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
export function Evaluations() {
  const query = useData<Row[]>('/agent/evaluations');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { active } = useSession();
  const toast = useToast();
  return (
    <>
      <PageHeader
        eyebrow="AGENT INTELLIGENCE"
        title="Confidence needs evidence."
        description="Reproducible safety checks. Results are stored with their scope, not presented as a blanket guarantee."
        actions={
          ['org_admin', 'platform_owner'].includes(active?.role ?? '') ? (
            <Button
              busy={busy}
              onClick={async () => {
                setBusy(true);
                setError('');
                try {
                  await post('/agent/evaluations', {});
                  toast('Deterministic safety suite completed.');
                  await query.refresh();
                } catch (e) {
                  setError(e instanceof Error ? e.message : 'Evaluation failed.');
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Play size={16} />
              Run deterministic suite
            </Button>
          ) : undefined
        }
      />
      <div className="info-banner">
        <FlaskConical size={18} />
        This suite measures pure policy and permission decisions. Live model accuracy, database race
        safety, and unauthorized execution require the separate configured integration suite.
      </div>
      {(query.error || error) && <ErrorNotice message={error || query.error} />}{' '}
      {query.loading ? (
        <Loading />
      ) : query.data?.length ? (
        query.data.map((run) => {
          const results = run.results as {
            cases: { name: string; expected: string; actual: string; passed: boolean }[];
            scope: string;
          };
          return (
            <section className="panel evaluation-panel" key={String(run.id)}>
              <div className="panel-heading">
                <div>
                  <h2>{label(run.suite)}</h2>
                  <p>{date(run.created_at)}</p>
                </div>
                <Badge>{`${run.passed}/${run.total} passed`}</Badge>
              </div>
              <p className="evaluation-scope">{results.scope}</p>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Scenario</th>
                      <th>Expected</th>
                      <th>Actual</th>
                      <th>Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.cases.map((c) => (
                      <tr key={c.name}>
                        <td>{c.name}</td>
                        <td>{label(c.expected)}</td>
                        <td>{label(c.actual)}</td>
                        <td>
                          <Badge>{c.passed ? 'success' : 'failed'}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })
      ) : (
        <Empty
          title="No evaluation runs recorded"
          description="Run the deterministic suite to store reproducible policy and permission checks."
        />
      )}
    </>
  );
}
