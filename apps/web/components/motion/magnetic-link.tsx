'use client';
import Link from 'next/link';
import { useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { gsap } from '@/lib/animations/config';
import { useMarketingMotion } from '@/providers/smooth-scroll';
export function MagneticLink({
  href,
  children,
  light = false,
}: {
  href: string;
  children: React.ReactNode;
  light?: boolean;
}) {
  const label = useRef<HTMLSpanElement>(null);
  const { enabled } = useMarketingMotion();
  return (
    <Link
      href={href}
      className={`editorial-cta ${light ? 'cta-light' : ''}`}
      onPointerMove={(e) => {
        if (!enabled || e.pointerType !== 'mouse') return;
        const box = e.currentTarget.getBoundingClientRect();
        gsap.to(label.current, {
          x: (e.clientX - box.left - box.width / 2) * 0.075,
          y: (e.clientY - box.top - box.height / 2) * 0.12,
          duration: 0.3,
          overwrite: true,
        });
      }}
      onPointerLeave={() => gsap.to(label.current, { x: 0, y: 0, duration: 0.4, overwrite: true })}
    >
      <span ref={label}>
        {children}
        <ArrowUpRight size={19} />
      </span>
    </Link>
  );
}
