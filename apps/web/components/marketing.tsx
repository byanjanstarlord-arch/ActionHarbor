'use client';
import { useRef } from 'react';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { SmoothScrollProvider, useMarketingMotion } from '@/providers/smooth-scroll';
import { useMarketingStory } from '@/hooks/use-marketing-story';
import { SceneMotion } from '@/lib/three/scene-types';
import { SceneViewport } from '@/components/three/scene-viewport';
import { MagneticLink } from '@/components/motion/magnetic-link';
import { MarketingNavigation } from './marketing/navigation';
import { WorkflowStory } from './marketing/workflow-story';
import { FeatureGallery } from './marketing/feature-gallery';
import { WorkspacePreview } from './marketing/workspace-preview';
import {
  ApprovalParallax,
  ControlPrinciples,
  FinalInvitation,
  MarketingFooter,
  TypographicBridge,
} from './marketing/editorial-sections';
import { DeploymentPage, PlatformPage } from './marketing/secondary-pages';
type Page = 'home' | 'features' | 'pricing';
export function Marketing({ page = 'home' }: { page?: Page }) {
  return (
    <SmoothScrollProvider>
      <MarketingExperience page={page} />
    </SmoothScrollProvider>
  );
}
function MarketingExperience({ page }: { page: Page }) {
  const root = useRef<HTMLDivElement>(null);
  const { enabled } = useMarketingMotion();
  const motion = useRef(new SceneMotion());
  useMarketingStory(root, motion, page);
  return (
    <div
      ref={root}
      className={`experience experience-${page}`}
      data-motion={enabled ? 'on' : 'off'}
    >
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <MarketingNavigation />
      <main id="main">
        {page === 'home' ? (
          <>
            <section className="cinematic-hero">
              <div className="hero-milk-transition" />
              <div className="cinematic-hero-topline" data-hero-detail>
                <span>AI-POWERED CUSTOMER OPERATIONS</span>
                <span>Intelligence, with accountability.</span>
              </div>
              <h1 className="hero-headline">
                <span className="hero-line-mask">
                  <span data-hero-line>Every customer request.</span>
                </span>
                <span className="hero-line-mask">
                  <em data-hero-line>Resolved with control.</em>
                </span>
              </h1>
              <div className="hero-art">
                <SceneViewport motion={motion} />
              </div>
              <div className="hero-object-caption" data-hero-detail>
                <span className="object-caption-line" />
                <span>
                  A deliberate balance.
                  <br />
                  <strong>Intelligence × Control</strong>
                </span>
              </div>
              <div className="cinematic-hero-bottom">
                <div className="hero-narrative" data-hero-detail>
                  <span className="hero-narrative-mark" aria-hidden="true">
                    ↳
                  </span>
                  <p>
                    Intelligent agents, secure workflows, and human oversight — brought together in
                    one beautifully controlled operations platform.
                  </p>
                </div>
                <div className="cinematic-hero-actions" data-hero-detail>
                  <MagneticLink href="/signup">Explore the platform</MagneticLink>
                  <a href="#how-it-works" className="hero-process-link">
                    See how it works
                    <ArrowUpRight size={17} />
                  </a>
                </div>
              </div>
              <a className="hero-scroll-indicator" href="#introduction" data-hero-detail>
                <span>Follow the process</span>
                <ArrowDown size={16} />
              </a>
              <span className="hero-edition" data-hero-detail>
                BUILT FOR THE MOMENTS THAT MATTER
              </span>
            </section>
            <div id="introduction">
              <TypographicBridge />
            </div>
            <WorkflowStory />
            <FeatureGallery />
            <ApprovalParallax />
            <WorkspacePreview />
            <ControlPrinciples />
          </>
        ) : page === 'features' ? (
          <PlatformPage />
        ) : (
          <DeploymentPage />
        )}
        <FinalInvitation />
      </main>
      <MarketingFooter />
    </div>
  );
}
