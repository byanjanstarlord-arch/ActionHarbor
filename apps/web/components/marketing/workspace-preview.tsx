import {
  ArrowDownRight,
  Check,
  GitBranch,
  LayoutDashboard,
  MessageSquare,
  Package,
  RotateCcw,
  ShieldCheck,
  Workflow,
} from 'lucide-react';
import Link from 'next/link';
export function WorkspacePreview() {
  return (
    <section className="workspace-reveal atelier-section">
      <div className="workspace-reveal-title">
        <span className="section-kicker">YOUR OPERATIONS, IN FULL VIEW</span>
        <h2>
          Beautifully clear.
          <br />
          <em>Completely in control.</em>
        </h2>
        <p>
          For the people who keep everything moving. A considered workspace for conversations,
          decisions, and the actions in between.
        </p>
      </div>
      <div className="preview-stage">
        <div className="preview-floating-note">
          <ShieldCheck size={18} />
          <span>
            The right decision.
            <br />
            <strong>Before the next action.</strong>
          </span>
        </div>
        <div className="product-preview" data-dashboard-preview>
          <aside>
            <div className="preview-brand">
              <span>A</span>ActionHarbor.
            </div>
            <small>HARBOR SUPPLY · EXAMPLE</small>
            {[
              [LayoutDashboard, 'Overview'],
              [MessageSquare, 'Conversations'],
              [Package, 'Orders'],
              [RotateCcw, 'Refunds'],
              [ShieldCheck, 'Approvals'],
              [GitBranch, 'Execution traces'],
            ].map(([Icon, title], i) => (
              <span className={i === 0 ? 'selected' : ''} key={String(title)}>
                {Icon && typeof Icon !== 'string' && <Icon size={15} />}
                <span>{String(title)}</span>
              </span>
            ))}
            <div className="preview-sidebar-foot">Intelligence with accountability.</div>
          </aside>
          <div className="preview-workspace">
            <header>
              <span>Workspace / Overview</span>
              <span>
                Simulated commerce <ShieldCheck size={12} />
              </span>
            </header>
            <div className="preview-body">
              <div className="preview-page-heading">
                <span>YOUR COMMAND CENTER</span>
                <h3>A clear view of every request.</h3>
                <p>Know what’s moving. See what needs you.</p>
              </div>
              <div className="preview-metrics">
                {[
                  ['12', 'Conversations'],
                  ['03', 'Awaiting review'],
                  ['08', 'Completed workflows'],
                ].map(([value, title]) => (
                  <div key={title}>
                    <small>{title}</small>
                    <strong>{value}</strong>
                    <span>Illustrative records</span>
                  </div>
                ))}
              </div>
              <div className="preview-data-grid">
                <div className="preview-chart">
                  <div>
                    <strong>Request activity</strong>
                    <span>ILLUSTRATIVE DATA</span>
                  </div>
                  <svg
                    viewBox="0 0 560 170"
                    role="img"
                    aria-label="Illustrative request activity chart; not live operational data"
                  >
                    <defs>
                      <linearGradient id="chart-wash" x1="0" x2="0" y1="0" y2="1">
                        <stop stopColor="#EC5E27" stopOpacity=".17" />
                        <stop offset="1" stopColor="#EC5E27" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path d="M0 35H560M0 80H560M0 125H560" stroke="#E9DFD7" strokeDasharray="3 5" />
                    <path
                      d="M0 135C35 132 43 106 75 112S117 80 150 92S204 65 235 77S277 39 310 61S359 28 390 42S439 30 467 36S521 5 560 12V170H0Z"
                      fill="url(#chart-wash)"
                    />
                    <path
                      className="preview-chart-line"
                      d="M0 135C35 132 43 106 75 112S117 80 150 92S204 65 235 77S277 39 310 61S359 28 390 42S439 30 467 36S521 5 560 12"
                      fill="none"
                      stroke="#EC5E27"
                      strokeWidth="3"
                    />
                    <path
                      d="M0 155C30 153 50 132 80 137S125 111 156 123S200 97 240 109S279 78 315 92S365 67 401 73S447 58 481 67S530 40 560 47"
                      fill="none"
                      stroke="#381932"
                      strokeWidth="2"
                    />
                  </svg>
                  <footer>
                    <span>Mon</span>
                    <span>Tue</span>
                    <span>Wed</span>
                    <span>Thu</span>
                    <span>Fri</span>
                  </footer>
                </div>
                <div className="preview-decision">
                  <ShieldCheck size={22} />
                  <small>A MOMENT FOR HUMAN JUDGMENT</small>
                  <strong>
                    Review with
                    <br />
                    <em>the full picture.</em>
                  </strong>
                  <p>
                    Order AH-1043
                    <br />
                    Proposed refund: ₹25,000
                  </p>
                  <span>Pending approval</span>
                </div>
              </div>
              <div className="preview-run-heading">
                <strong>Recent workflows</strong>
                <Workflow size={15} />
              </div>
              {[
                ['AH-1042', 'Order lookup', 'Completed'],
                ['AH-1043', 'Refund request', 'Pending approval'],
              ].map(([order, action, status], i) => (
                <div className="preview-run" key={order}>
                  <span>
                    <Check size={13} />
                    {order}
                  </span>
                  <span>{action}</span>
                  <span className={i ? 'waiting' : 'done'}>{status}</span>
                  <ArrowDownRight size={14} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="preview-caption">
        <span>ILLUSTRATIVE WORKSPACE · SIMULATED DATA</span>
        <Link href="/signup">
          Open your own workspace
          <ArrowDownRight size={17} />
        </Link>
      </div>
    </section>
  );
}
