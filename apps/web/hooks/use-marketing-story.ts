'use client';
import type { RefObject } from 'react';
import { gsap, ScrollTrigger, useGSAP, ease } from '@/lib/animations/config';
import type { SceneMotion } from '@/lib/three/scene-types';
import { useMarketingMotion } from '@/providers/smooth-scroll';
export function useMarketingStory(
  root: RefObject<HTMLDivElement | null>,
  motion: RefObject<SceneMotion>,
  page: string,
) {
  const { enabled } = useMarketingMotion();
  useGSAP(
    () => {
      if (!enabled) return;
      const ctx = root.current;
      if (!ctx) return;
      const entrance = gsap.timeline({ defaults: { ease: ease.entrance } });
      entrance
        .from('[data-site-nav]', { y: -15, opacity: 0, duration: 0.7 })
        .from(
          '[data-hero-line]',
          { yPercent: 110, rotate: 2, duration: 1.25, stagger: 0.12 },
          '-.35',
        )
        .from('.hero-art', { scale: 0.8, y: 50, opacity: 0, duration: 1.5 }, '-.95')
        .from('[data-hero-detail]', { y: 18, opacity: 0, duration: 0.7, stagger: 0.12 }, '-.75');
      const desktop = gsap.matchMedia();
      desktop.add('(min-width: 1024px)', () => {
        if (page === 'home') {
          const hero = ctx.querySelector('.cinematic-hero');
          const heroOut = gsap.timeline({
            scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.6 },
          });
          heroOut
            .to('.hero-art', { y: 150, scale: 0.76, ease: 'none' }, 0)
            .to('.hero-headline', { y: -70, opacity: 0, ease: 'none' }, 0)
            .to('.hero-milk-transition', { opacity: 1, ease: 'none' }, 0.1)
            .to(
              motion.current,
              { progress: 1, ease: 'none', onUpdate: () => motion.current.invalidate?.() },
              0,
            );
          gsap.fromTo(
            '.approval-parallax .approval-specimen',
            { y: 75, rotation: 6 },
            {
              y: -30,
              rotation: -3,
              ease: 'none',
              scrollTrigger: {
                trigger: '.approval-parallax',
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.7,
              },
            },
          );
          gsap.fromTo(
            '.approval-ghost-type',
            { y: 65 },
            {
              y: -70,
              ease: 'none',
              scrollTrigger: {
                trigger: '.approval-parallax',
                start: 'top bottom',
                end: 'bottom top',
                scrub: 1,
              },
            },
          );
          gsap.fromTo(
            '.approval-evidence-note',
            { y: -15 },
            {
              y: 45,
              ease: 'none',
              scrollTrigger: {
                trigger: '.approval-parallax',
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.8,
              },
            },
          );
          gsap.fromTo(
            '[data-dashboard-preview]',
            { scale: 0.75, rotationX: 10, y: 100 },
            {
              scale: 1,
              rotationX: 0,
              y: 0,
              ease: 'none',
              scrollTrigger: {
                trigger: '.preview-stage',
                start: 'top 90%',
                end: 'center 55%',
                scrub: 0.7,
              },
            },
          );
          gsap.from('.preview-floating-note', {
            y: 65,
            opacity: 0,
            duration: 0.8,
            scrollTrigger: { trigger: '.preview-stage', start: 'top 60%' },
          });
          gsap.utils.toArray<HTMLElement>('.principle-panel', ctx).forEach((panel, i, all) => {
            if (!all[i + 1]) return;
            gsap.to(panel, {
              scale: 0.955,
              y: -18,
              opacity: 0.45,
              transformOrigin: 'top center',
              ease: 'none',
              scrollTrigger: { trigger: all[i + 1], start: 'top 85%', end: 'top 25%', scrub: 0.5 },
            });
          });
        }
      });
      if (page === 'home') {
        gsap.fromTo(
          '.mask-target',
          { clipPath: 'inset(0 100% 0 0)' },
          {
            clipPath: 'inset(0 0% 0 0)',
            ease: 'none',
            scrollTrigger: {
              trigger: '.typographic-bridge',
              start: 'top 75%',
              end: 'center 40%',
              scrub: 0.6,
            },
          },
        );
        gsap.to('.mask-source', {
          opacity: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: '.typographic-bridge',
            start: 'top 67%',
            end: 'center 45%',
            scrub: 0.6,
          },
        });
        gsap.from('.finale-art', {
          y: 65,
          rotation: -12,
          opacity: 0.1,
          duration: 1.2,
          ease: ease.entrance,
          scrollTrigger: { trigger: '.final-invitation', start: 'top 75%' },
        });
      }
      gsap.utils
        .toArray<HTMLElement>('[data-editorial-reveal]', ctx)
        .forEach((el) =>
          gsap.from(el, {
            y: 30,
            opacity: 0,
            duration: 0.85,
            ease: ease.entrance,
            scrollTrigger: { trigger: el, start: 'top 92%', once: true },
          }),
        );
      ScrollTrigger.create({
        start: 0,
        end: 'max',
        onUpdate: (self) => {
          ctx.querySelector('[data-site-nav]')?.classList.toggle('is-scrolled', self.scroll() > 35);
        },
      });
      let cancelled = false;
      void document.fonts.ready.then(() => {
        if (!cancelled) ScrollTrigger.refresh();
      });
      return () => {
        cancelled = true;
        desktop.revert();
      };
    },
    { scope: root, dependencies: [enabled, page], revertOnUpdate: true },
  );
}
