import { ArrowDownRight, ArrowUpRight, Check, GitBranch, Layers3 } from 'lucide-react';
import Link from 'next/link';
import { useRef } from 'react';
import { SceneMotion } from '@/lib/three/scene-types';
import { SceneViewport } from '@/components/three/scene-viewport';
import { MagneticLink } from '@/components/motion/magnetic-link';
import { FeatureGallery } from './feature-gallery';
export function PlatformPage() {
  const motion = useRef(new SceneMotion(0.3));
  return (
    <>
      <section className="secondary-hero">
        <div>
          <span className="section-kicker" data-hero-detail>
            THE ACTIONHARBOR PLATFORM
          </span>
          <h1>
            <span data-hero-line>Built around</span>
            <em data-hero-line>the work.</em>
          </h1>
          <p data-hero-detail>
            From the first question to the final recorded action. A connected system for customers,
            support teams, and the people who make the call.
          </p>
          <Link className="editorial-link" href="#capabilities" data-hero-detail>
            Explore the capabilities
            <ArrowDownRight size={19} />
          </Link>
        </div>
        <div className="secondary-art hero-art">
          <SceneViewport motion={motion} />
        </div>
      </section>
      <FeatureGallery vertical />
    </>
  );
}
export function DeploymentPage() {
  return (
    <>
      <section className="deployment-hero">
        <span className="section-kicker" data-hero-detail>
          YOUR INFRASTRUCTURE. YOUR CONTROL.
        </span>
        <h1>
          <span data-hero-line>Built to run</span>
          <em data-hero-line>in your environment.</em>
        </h1>
        <div className="deployment-intro">
          <span className="deployment-symbol" aria-hidden="true">
            ↳
          </span>
          <p data-hero-detail>
            ActionHarbor V1 is a deployable product foundation. Connect your Supabase workspace and
            chosen AI provider, then make it your own.
          </p>
        </div>
      </section>
      <section className="deployment-editorial atelier-section">
        <div className="deployment-offer">
          <Layers3 size={27} />
          <span className="section-kicker">THE COMPLETE FOUNDATION</span>
          <h2>
            One product.
            <br />
            <em>Your environment.</em>
          </h2>
          <p>
            A Next.js frontend. An Express backend. A stateful LangGraph workflow, with Supabase as
            the permanent data layer.
          </p>
          <ul>
            {[
              'Customer portal and admin command center',
              'Deterministic policies and human approvals',
              'Persistent checkpoints and idempotent mock operations',
              'Gemini and OpenRouter provider configuration',
            ].map((text) => (
              <li key={text}>
                <Check size={17} />
                {text}
              </li>
            ))}
          </ul>
          <MagneticLink href="/signup">Create your account</MagneticLink>
        </div>
        <div className="deployment-facts">
          <article>
            <span>01 / INFRASTRUCTURE</span>
            <h3>A clear separation of responsibilities.</h3>
            <p>
              You manage hosting, Supabase, and AI provider usage. Actual costs depend on your
              infrastructure and selected models.
            </p>
          </article>
          <article>
            <span>02 / THE CURRENT RELEASE</span>
            <h3>Useful operations. Simulated transactions.</h3>
            <p>
              V1 has no live payment gateway or hosted subscription. All refund transactions are
              explicitly simulated.
            </p>
          </article>
          <article>
            <span>03 / GETTING TO PRODUCTION</span>
            <h3>Configure. Verify. Deploy.</h3>
            <p>
              The repository includes migrations, setup instructions, tests, deployment preparation,
              and an honest record of remaining verification.
            </p>
            <Link href="/features">
              See the product capabilities
              <ArrowUpRight size={17} />
            </Link>
          </article>
          <div className="deployment-system">
            <GitBranch size={20} />
            <span>Next.js → Express → LangGraph → Supabase</span>
          </div>
        </div>
      </section>
    </>
  );
}
