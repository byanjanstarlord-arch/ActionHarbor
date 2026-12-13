import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  CornerDownRight,
  Fingerprint,
  GitBranch,
  LockKeyhole,
  MessageSquare,
  ShieldCheck,
  Workflow,
} from 'lucide-react';

export function ConversationIllustration() {
  return (
    <div className="specimen conversation-specimen">
      <div className="specimen-heading">
        <span className="avatar-letter">AS</span>
        <div>
          <strong>Ananya Sharma</strong>
          <small>Customer support · illustrative</small>
        </div>
        <MessageSquare size={17} />
      </div>
      <div className="specimen-chat incoming">
        My display arrived damaged.
        <br />
        Can you help with a refund?
      </div>
      <div className="specimen-tool">
        <CornerDownRight size={14} />
        <span>lookup_order</span>
        <Check size={13} />
      </div>
      <div className="specimen-chat outgoing">
        I found order AH-1043. I’ll check the refund policy before taking any action.
      </div>
      <div className="specimen-bottom">
        <span>Evidence before an answer.</span>
        <Fingerprint size={17} />
      </div>
    </div>
  );
}
export function ToolIllustration() {
  return (
    <div className="tool-specimen">
      <div className="tool-intent">
        <span>THE REQUEST</span>
        <p>“Where is my order?”</p>
      </div>
      <div className="tool-connection" />
      <div className="tool-options">
        <span className="tool-option chosen">
          <Check size={15} />
          lookup_order
          <ArrowUpRight size={16} />
        </span>
        <span className="tool-option">draft_refund</span>
        <span className="tool-option">create_ticket</span>
      </div>
      <div className="tool-contract">
        <small>VALIDATED INPUT</small>
        <code>orderNumber: &quot;AH-1043&quot;</code>
        <p>One permitted tool. A strict schema.</p>
      </div>
    </div>
  );
}
export function PolicyIllustration() {
  return (
    <div className="policy-specimen">
      <div className="policy-stamp">
        <ShieldCheck size={22} />
        <span>
          DECISION ENGINE
          <br />
          <strong>Policy, not probability.</strong>
        </span>
      </div>
      <div className="policy-example">
        <span>Refund proposal</span>
        <strong>₹25,000</strong>
        <small>Illustrative order value</small>
      </div>
      <div className="decision-paths">
        <span>
          <i className="decision-dot allow" />
          Allow
        </span>
        <span className="selected">
          <i className="decision-dot review" />
          Human approval
          <ArrowDownRight size={17} />
        </span>
        <span>
          <i className="decision-dot deny" />
          Deny
        </span>
      </div>
      <p>
        Above the ₹5,000 automatic threshold.
        <br />
        The workflow pauses for your decision.
      </p>
    </div>
  );
}
export function ApprovalIllustration() {
  return (
    <div className="specimen approval-specimen">
      <div className="specimen-heading">
        <ShieldCheck size={20} />
        <span className="sample-status">Awaiting your judgment</span>
      </div>
      <small className="sample-label">ILLUSTRATIVE APPROVAL · MOCK COMMERCE</small>
      <h3>
        A second look.
        <br />
        <em>At the right moment.</em>
      </h3>
      <div className="sample-money">
        ₹25,000<small>Proposed simulated refund</small>
      </div>
      <dl>
        <div>
          <dt>Order</dt>
          <dd>AH-1043 · Delivered</dd>
        </div>
        <div>
          <dt>Policy</dt>
          <dd>Human approval required</dd>
        </div>
        <div>
          <dt>Execution</dt>
          <dd>Paused. Nothing has moved.</dd>
        </div>
      </dl>
      <div className="approval-authority">
        <LockKeyhole size={15} />
        <span>Only an authorized administrator can decide.</span>
      </div>
    </div>
  );
}
export function CheckpointIllustration() {
  return (
    <div className="checkpoint-specimen">
      <div className="checkpoint-orbit">
        <GitBranch size={32} />
        <span>State persists.</span>
      </div>
      <div className="checkpoint-states">
        <div>
          <i />
          <span>Proposal saved</span>
          <Check size={14} />
        </div>
        <div>
          <i />
          <span>Waiting for approval</span>
          <span className="state-pause">Ⅱ</span>
        </div>
        <div className="checkpoint-restart">
          <span>SERVER RESTART</span>
          <span>Progress remains.</span>
        </div>
        <div>
          <i />
          <span>Resume from checkpoint</span>
          <ArrowUpRight size={14} />
        </div>
        <div>
          <i />
          <span>Execute once</span>
          <Fingerprint size={14} />
        </div>
      </div>
    </div>
  );
}
export function TraceIllustration() {
  return (
    <div className="trace-specimen">
      <header>
        <Workflow size={19} />
        <span>THE EXECUTION RECORD</span>
      </header>
      {[
        ['Request received', 'Customer message persisted'],
        ['Order retrieved', 'Ownership verified'],
        ['Policy evaluated', 'Human review required'],
        ['Waiting for approval', 'No operation executed'],
      ].map(([title, detail], i) => (
        <div className={`sample-trace-event ${i === 3 ? 'waiting' : ''}`} key={title}>
          <span className="sample-trace-marker">{i === 3 ? 'Ⅱ' : <Check size={12} />}</span>
          <div>
            <strong>{title}</strong>
            <small>{detail}</small>
          </div>
          <span className="sample-event-index">0{i + 1}</span>
        </div>
      ))}
      <footer>
        Safe summaries. Evidence. Decisions.
        <br />
        Never private model reasoning.
      </footer>
    </div>
  );
}
export function WorkflowContext({ stage }: { stage: number }) {
  const examples = [
    {
      title: 'Request received',
      value: '“My display arrived damaged.”',
      detail: 'A customer asks for help in their own words.',
    },
    {
      title: 'Evidence retrieved',
      value: 'AH-1043 · Delivered',
      detail: 'Order ownership and payment status verified.',
    },
    {
      title: 'Human approval required',
      value: '₹25,000 · Awaiting review',
      detail: 'The proposed value exceeds the automatic limit.',
    },
    {
      title: 'Authorized execution',
      value: 'Validate. Execute. Record.',
      detail: 'After approval, the backend rechecks policy and prevents duplicates.',
    },
  ];
  const current = examples[stage]!;
  return (
    <div className="workflow-evidence" key={stage}>
      <div>
        <span className="evidence-state-light" />
        {current.title}
      </div>
      <strong>{current.value}</strong>
      <p>{current.detail}</p>
      <small>ILLUSTRATIVE WORKFLOW · NOT A LIVE REQUEST</small>
    </div>
  );
}
