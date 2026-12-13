'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import Lenis from 'lenis';
import { gsap, ScrollTrigger } from '@/lib/animations/config';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
const MotionContext = createContext({ enabled: false, reduced: true, toggle: () => {} });
export function SmoothScrollProvider({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const enabled = !reduced && !paused;
  useEffect(() => {
    if (!enabled || !window.matchMedia('(min-width: 1024px) and (pointer: fine)').matches) return;
    const lenis = new Lenis({
      autoRaf: false,
      lerp: 0.085,
      smoothWheel: true,
      anchors: { offset: -90 },
      prevent: (node) => Boolean(node.closest('dialog,[data-native-scroll]')),
    });
    const update = (time: number) => lenis.raf(time * 1000);
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(update);
    return () => {
      gsap.ticker.remove(update);
      lenis.off('scroll', ScrollTrigger.update);
      lenis.destroy();
    };
  }, [enabled]);
  return (
    <MotionContext.Provider value={{ enabled, reduced, toggle: () => setPaused((p) => !p) }}>
      {children}
    </MotionContext.Provider>
  );
}
export const useMarketingMotion = () => useContext(MotionContext);
