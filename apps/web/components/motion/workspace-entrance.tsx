'use client';
import { useRef } from 'react';
import { usePathname } from 'next/navigation';
import { gsap, useGSAP } from '@/lib/animations/config';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
export function WorkspaceEntrance({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const reduced = useReducedMotion();
  useGSAP(
    () => {
      if (reduced) return;
      gsap.from('.page-heading', { opacity: 0.3, y: 9, duration: 0.42, ease: 'power2.out' });
    },
    { scope: root, dependencies: [pathname, reduced], revertOnUpdate: true },
  );
  return (
    <div className="workspace-entrance" ref={root}>
      {children}
    </div>
  );
}
