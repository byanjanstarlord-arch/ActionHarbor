import {
  ArrowDownRight,
  ArrowUpRight,
  Fingerprint,
  LockKeyhole,
  Pause,
  Play,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';
import { useRef } from 'react';
import { Brand } from '@/components/brand';
import { MagneticLink } from '@/components/motion/magnetic-link';
import { SceneViewport } from '@/components/three/scene-viewport';
import { useMarketingMotion } from '@/providers/smooth-scroll';
import { SceneMotion } from '@/lib/three/scene-types';
import { ApprovalIllustration } from './product-illustrations';

export function TypographicBridge() {
  return (
    <section className="typographic-bridge atelier-section">
      <div className="section-caption">
        <span>THE SPACE BETWEEN A QUESTION AND A RESOLUTION</span>
        <ArrowDownRight size={20} />
      </div>
      <h2>
        <span className="mask-source">From conversation.</span>
        <span className="mask-target">
          To controlled <em>action.</em>
        </span>
      </h2>
      <div className="bridge-bottom">
        <span className="bridge-symbol" aria-hidden="true">
          ↳
        </span>
        <p>
          An answer is a beginning. What happens next takes intelligence, clear rules, and a little
          human judgment.
        </p>
        <span>
          That’s where
          <br />
          ActionHarbor comes in.
        </span>
      </div>
    </section>
  );
}
export function ApprovalParallax() {
  return (
    <section className="approval-parallax atelier-section">
      <span className="approval-ghost-type" aria-hidden="true">
        Judgment.
      </span>
      <div className="approval-parallax-copy" data-editorial-reveal>
        <span className="section-kicker">SOME DECISIONS DESERVE A HUMAN</span>
        <h2>
          Automation knows
          <br />
          when to <em>ask.</em>
        </h2>
        <p>
          Not everything should happen automatically. See the customer’s request, the evidence, and
          the exact proposal before making a recorded decision.
        </p>
        <p>And before anything executes? The backend checks it all again.</p>
        <Link href="/signup" className="editorial-link">
          Put your team in control
          <ArrowUpRight size={19} />
        </Link>
      </div>
      <div className="approval-parallax-art">
        <ApprovalIllustration />
        <div className="approval-evidence-note">
          <Fingerprint size={19} />
          <span>
            Same proposal.
            <br />
            <strong>Independently verified.</strong>
          </span>
        </div>
      </div>
    </section>
  );
}
export function ControlPrinciples() {
  const principles = [
    {
      title: 'Understand every request.',
      emphasis: 'Understand',
      text: 'Context before conclusions. Answers grounded in actual order records, not invented facts.',
      tag: 'EVIDENCE FIRST',
      icon: Fingerprint,
    },
    {
      title: 'Enforce every policy.',
      emphasis: 'Enforce',
      text: 'Clear business rules, evaluated in deterministic code. The model can propose an action. It cannot rewrite the rules.',
      tag: 'YOUR BOUNDARIES',
      icon: ShieldCheck,
    },
    {
      title: 'Approve with confidence.',
      emphasis: 'Approve',
      text: 'High-risk actions wait for an authorized administrator. Every decision has an identity, a timestamp, and a reason.',
      tag: 'HUMAN AUTHORITY',
      icon: LockKeyhole,
    },
    {
      title: 'Execute with accountability.',
      emphasis: 'Execute',
      text: 'Persistent checkpoints, idempotent operations, and a trace you can inspect. Useful actions with a record to match.',
      tag: 'A COMPLETE RECORD',
      icon: ArrowDownRight,
    },
  ];
  return (
    <section className="control-principles atelier-section" id="security">
      <div className="principles-intro">
        <span className="section-kicker">TRUST IS AN ENGINEERING DECISION</span>
        <h2>
          Carefully considered.
          <br />
          <em>At every step.</em>
        </h2>
      </div>
      <div className="principle-stack">
        {principles.map(({ title, emphasis, text, tag, icon: Icon }, i) => (
          <article className={`principle-panel principle-${i}`} key={title}>
            <div className="principle-topline">
              <span>
                0{i + 1} / {tag}
              </span>
              <Icon size={22} />
            </div>
            <h3>
              <em>{emphasis}</em>
              {title.slice(emphasis.length)}
            </h3>
            <div className="principle-bottom">
              <span className="principle-rule" />
              <p>{text}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
export function FinalInvitation() {
  const motion = useRef(new SceneMotion(0.65));
  return (
    <section className="final-invitation">
      <div className="finale-art">
        <SceneViewport motion={motion} variant="finale" />
      </div>
      <div className="final-invitation-copy">
        <span className="section-kicker">EVERY CUSTOMER REQUEST. RESOLVED WITH CONTROL.</span>
        <h2>
          Support that moves forward.
          <br />
          <em>Control that never slips.</em>
        </h2>
        <MagneticLink href="/signup" light>
          Get started
        </MagneticLink>
        <p>Your people. Your policies. A clear course forward.</p>
      </div>
      <div className="final-invitation-foot">
        <span>Intelligence × Accountability</span>
        <ArrowDownRight size={22} />
      </div>
    </section>
  );
}
export function MarketingFooter() {
  const { enabled, reduced, toggle } = useMarketingMotion();
  return (
    <footer className="atelier-footer">
      <div className="atelier-footer-main">
        <div>
          <Brand />
          <p>Intelligence with a steady hand.</p>
        </div>
        <nav aria-label="Footer navigation">
          <Link href="/features">
            Platform
            <ArrowUpRight size={13} />
          </Link>
          <Link href="/#security">
            Security
            <ArrowUpRight size={13} />
          </Link>
          <Link href="/pricing">
            Deployment
            <ArrowUpRight size={13} />
          </Link>
          <Link href="/login">
            Sign in
            <ArrowUpRight size={13} />
          </Link>
        </nav>
      </div>
      <div className="atelier-footer-fine">
        <span>© {new Date().getFullYear()} ActionHarbor</span>
        <span>Commerce operations in V1 are simulated.</span>
        <button onClick={toggle} disabled={reduced} aria-pressed={!enabled}>
          {enabled ? <Pause size={12} /> : <Play size={12} />}{' '}
          {reduced ? 'Reduced motion' : enabled ? 'Motion on' : 'Motion off'}
        </button>
      </div>
    </footer>
  );
}
