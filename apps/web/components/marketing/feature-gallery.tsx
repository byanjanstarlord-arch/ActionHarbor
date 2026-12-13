'use client';
import { useRef } from 'react';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { gsap, useGSAP } from '@/lib/animations/config';
import { useMarketingMotion } from '@/providers/smooth-scroll';
import {
  ApprovalIllustration,
  CheckpointIllustration,
  ConversationIllustration,
  PolicyIllustration,
  ToolIllustration,
  TraceIllustration,
} from './product-illustrations';
const chapters = [
  {
    name: 'AI support agent',
    headline: (
      <>
        A conversation.
        <br />
        <em>With a way forward.</em>
      </>
    ),
    body: 'Understand the request. Gather the evidence. Help the customer take the next step.',
    visual: ConversationIllustration,
    className: 'chapter-conversation',
  },
  {
    name: 'Intelligent tool selection',
    headline: (
      <>
        The right tool.
        <br />
        <em>A defined purpose.</em>
      </>
    ),
    body: 'A controlled registry connects intent to a strictly validated, permission-aware capability.',
    visual: ToolIllustration,
    className: 'chapter-tools',
  },
  {
    name: 'Deterministic policy engine',
    headline: (
      <>
        Your rules.
        <br />
        <em>
          Without exceptions
          <br />
          invented by AI.
        </em>
      </>
    ),
    body: 'Allow, require approval, or deny. The policy engine makes decisions independently of the model.',
    visual: PolicyIllustration,
    className: 'chapter-policy',
  },
  {
    name: 'Human approval queue',
    headline: (
      <>
        Human judgment.
        <br />
        <em>
          Exactly where
          <br />
          it belongs.
        </em>
      </>
    ),
    body: 'The request, evidence, policy, and exact proposal. Together, ready for a recorded decision.',
    visual: ApprovalIllustration,
    className: 'chapter-approval',
  },
  {
    name: 'Persistent workflow recovery',
    headline: (
      <>
        A pause.
        <br />
        <em>Never a lost place.</em>
      </>
    ),
    body: 'Durable PostgreSQL checkpoints preserve progress across approval waits and restarts.',
    visual: CheckpointIllustration,
    className: 'chapter-recovery',
  },
  {
    name: 'Execution traces',
    headline: (
      <>
        Every action.
        <br />
        <em>
          A story you
          <br />
          can inspect.
        </em>
      </>
    ),
    body: 'Follow the tools, evidence, policy decisions, and outcomes through a structured event trail.',
    visual: TraceIllustration,
    className: 'chapter-traces',
  },
];
export function FeatureGallery({ vertical = false }: { vertical?: boolean }) {
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const { enabled } = useMarketingMotion();
  useGSAP(
    () => {
      if (!enabled || vertical) return;
      const media = gsap.matchMedia();
      media.add('(min-width: 1024px)', () => {
        const section = root.current!,
          rail = track.current!;
        const distance = () => Math.max(0, rail.scrollWidth - section.clientWidth);
        gsap.to(rail, {
          x: () => -distance(),
          ease: 'none',
          scrollTrigger: {
            id: 'feature-gallery',
            trigger: section,
            start: 'top top',
            end: () => `+=${distance()}`,
            pin: true,
            scrub: 0.65,
            invalidateOnRefresh: true,
            anticipatePin: 1,
          },
        });
      });
      return () => media.revert();
    },
    { scope: root, dependencies: [enabled, vertical], revertOnUpdate: true },
  );
  return (
    <section
      ref={root}
      className={`capability-gallery ${vertical ? 'gallery-vertical' : ''}`}
      id="capabilities"
    >
      <div className="gallery-heading">
        <div>
          <span className="section-kicker">A DELIBERATE SET OF CAPABILITIES</span>
          <h2>
            Intelligence, <em>put to work.</em>
          </h2>
        </div>
        <span className="gallery-scroll-note">
          Six capabilities. One controlled platform.
          <ArrowDown size={16} />
        </span>
      </div>
      <div className="chapter-track" ref={track}>
        {chapters.map(({ name, headline, body, visual: Visual, className }, i) => (
          <article className={`capability-chapter ${className}`} key={name} tabIndex={0}>
            <div className="chapter-topline">
              <span>
                0{i + 1} / {name}
              </span>
              <ArrowUpRight size={18} />
            </div>
            <div className="chapter-visual">
              <Visual />
            </div>
            <div className="chapter-copy">
              <h3>{headline}</h3>
              <p>{body}</p>
            </div>
            <small className="chapter-disclaimer">ILLUSTRATIVE PRODUCT BEHAVIOR</small>
          </article>
        ))}
      </div>
      <div className="gallery-endnote">
        <span>Built to support action. Engineered to respect boundaries.</span>
        <Link href="/signup">
          Explore the workspace
          <ArrowUpRight size={16} />
        </Link>
      </div>
    </section>
  );
}
