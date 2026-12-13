'use client';
import dynamic from 'next/dynamic';
import { Component, useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { useMarketingMotion } from '@/providers/smooth-scroll';
import type { SceneMotion, SceneVariant } from '@/lib/three/scene-types';
import { SceneFallback } from './scene-fallback';
const Scene = dynamic(() => import('./hero-scene'), { ssr: false, loading: () => null });
class SceneBoundary extends Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
export function SceneViewport({
  motion,
  variant = 'hero',
}: {
  motion: MutableRefObject<SceneMotion>;
  variant?: SceneVariant;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const { enabled } = useMarketingMotion();
  const onFailure = useCallback(() => setFailed(true), []);
  const onReady = useCallback(() => setReady(true), []);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setNear(Boolean(entry?.isIntersecting));
        if (!entry?.isIntersecting) setReady(false);
      },
      { rootMargin: '150px' },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={root}
      className={`scene-viewport scene-${variant}`}
      data-scene-state={failed ? 'fallback' : ready && enabled ? 'ready' : 'static'}
      aria-hidden="true"
      onPointerMove={(e) => {
        if (!enabled || e.pointerType !== 'mouse') return;
        const bounds = e.currentTarget.getBoundingClientRect();
        motion.current.setPointer(
          ((e.clientX - bounds.left) / bounds.width - 0.5) * 2,
          ((e.clientY - bounds.top) / bounds.height - 0.5) * 2,
        );
      }}
      onPointerLeave={() => {
        motion.current.setPointer(0, 0);
      }}
    >
      <div className={`scene-static ${ready && enabled && !failed ? 'scene-static-hidden' : ''}`}>
        <SceneFallback compact={variant === 'workflow'} />
      </div>
      {enabled && near && !failed && (
        <SceneBoundary fallback={<SceneFallback />}>
          <Scene motion={motion} variant={variant} onFailure={onFailure} onReady={onReady} />
        </SceneBoundary>
      )}
    </div>
  );
}
