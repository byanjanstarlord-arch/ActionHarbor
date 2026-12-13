'use client';
import { useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { gsap, ScrollTrigger, useGSAP } from '@/lib/animations/config';
import { SceneMotion } from '@/lib/three/scene-types';
import { useMarketingMotion } from '@/providers/smooth-scroll';
import { SceneViewport } from '@/components/three/scene-viewport';
import { WorkflowContext } from './product-illustrations';
export const stages = [
  {
    title: 'First, understand.',
    name: 'Customer request',
    description:
      'A question. A damaged delivery. A change of plan. Start with what your customer needs, in their own words.',
    detail: 'Natural-language input',
  },
  {
    title: 'Then, investigate.',
    name: 'Agent analysis',
    description:
      'The agent selects controlled tools to find real order details and the relevant policy. Every result stays within the customer’s account.',
    detail: 'Verified evidence',
  },
  {
    title: 'Know when to ask.',
    name: 'Policy & approval',
    description:
      'Deterministic rules make the call. High-risk proposals pause, with the evidence and exact action ready for a human decision.',
    detail: 'Human judgment',
  },
  {
    title: 'Finally, act. Once.',
    name: 'Controlled execution',
    description:
      'The backend rechecks authorization and current policy, executes the permitted operation, and records the outcome.',
    detail: 'An accountable action',
  },
] as const;
export function WorkflowStory() {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const { enabled } = useMarketingMotion();
  const motion = useRef(new SceneMotion());
  const select = (index: number) => {
    setActive(index);
    motion.current.setStage(index);
  };
  useGSAP(
    () => {
      if (!enabled) return;
      const media = gsap.matchMedia();
      media.add('(min-width: 1024px)', () => {
        ScrollTrigger.create({
          id: 'workflow-story',
          trigger: root.current,
          start: 'top top',
          end: '+=2400',
          pin: true,
          anticipatePin: 1,
          onUpdate: (self) => {
            const stage = Math.min(3, Math.floor(self.progress * 4));
            setActive(stage);
            motion.current.setStage(stage, self.progress);
          },
        });
      });
      return () => media.revert();
    },
    { scope: root, dependencies: [enabled], revertOnUpdate: true },
  );
  const current = stages[active]!;
  return (
    <section id="how-it-works" className="workflow-story atelier-section" ref={root}>
      <div className="section-caption">
        <span>A CLEAR COURSE TO RESOLUTION</span>
        <span>Intelligence, with a steady hand.</span>
      </div>
      <div className="workflow-story-layout">
        <div className="workflow-story-copy">
          <span className="chapter-counter">
            0{active + 1}
            <span>/ 04</span>
          </span>
          <h2>
            {current.title.split(' ').slice(0, -1).join(' ')}
            <br />
            <em>{current.title.split(' ').at(-1)}</em>
          </h2>
          <p>{current.description}</p>
          <div className="stage-detail">
            <span />
            {current.detail}
          </div>
          <div className="workflow-tabs" role="tablist" aria-label="Workflow stages">
            {stages.map((stage, i) => (
              <button
                key={stage.name}
                role="tab"
                id={`workflow-tab-${i}`}
                aria-selected={i === active}
                aria-controls="workflow-stage"
                tabIndex={active === i ? 0 : -1}
                onClick={() => select(i)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                    e.preventDefault();
                    const next = (i + (e.key === 'ArrowRight' ? 1 : 3)) % 4;
                    select(next);
                    document.getElementById(`workflow-tab-${next}`)?.focus();
                  }
                }}
              >
                <span>0{i + 1}</span>
                <strong>{stage.name}</strong>
                <ArrowUpRight size={14} />
              </button>
            ))}
          </div>
        </div>
        <div
          className="workflow-story-visual"
          role="tabpanel"
          id="workflow-stage"
          aria-labelledby={`workflow-tab-${active}`}
        >
          <div className="workflow-scene-frame">
            <span className="coordinate top">REQUEST → EVIDENCE</span>
            <SceneViewport motion={motion} variant="workflow" />
            <span className="coordinate bottom">DECISION → AUTHORIZED ACTION</span>
          </div>
          <WorkflowContext stage={active} />
        </div>
      </div>
      <div className="workflow-static-narrative">
        {stages.map((s, i) => (
          <article key={s.name}>
            <span>
              0{i + 1} / {s.name}
            </span>
            <h3>{s.title}</h3>
            <p>{s.description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
