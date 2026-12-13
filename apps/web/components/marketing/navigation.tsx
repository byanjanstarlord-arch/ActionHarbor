'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { Brand } from '@/components/brand';
import { gsap, useGSAP } from '@/lib/animations/config';
import { useMarketingMotion } from '@/providers/smooth-scroll';
const links = [
  ['/features', 'The platform'],
  ['/#how-it-works', 'The process'],
  ['/#security', 'The control'],
  ['/pricing', 'Deployment'],
] as const;
export function MarketingNavigation() {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const { enabled } = useMarketingMotion();
  useEffect(() => {
    if (!open) return;
    const node = dialog.current;
    const menuTrigger = trigger.current;
    node?.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      node?.close();
      document.body.style.overflow = previous;
      menuTrigger?.focus();
    };
  }, [open]);
  useGSAP(
    () => {
      if (open && enabled)
        gsap.from('.menu-chapter', {
          y: 35,
          opacity: 0,
          stagger: 0.07,
          duration: 0.6,
          ease: 'power3.out',
        });
    },
    { scope: dialog, dependencies: [open, enabled], revertOnUpdate: true },
  );
  return (
    <>
      <header className="atelier-nav" data-site-nav>
        <Brand dark />
        <nav aria-label="Website navigation">
          {links.map(([href, title]) => (
            <Link key={href} href={href}>
              <span>{title}</span>
            </Link>
          ))}
        </nav>
        <div className="atelier-nav-actions">
          <Link className="nav-signin" href="/login">
            Sign in
            <ArrowUpRight size={14} />
          </Link>
          <Link className="nav-workspace" href="/signup">
            Open workspace
            <ArrowUpRight size={16} />
          </Link>
          <button
            ref={trigger}
            className="atelier-menu-trigger"
            aria-label="Open menu"
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <Menu size={23} />
          </button>
        </div>
      </header>
      {open && (
        <dialog
          ref={dialog}
          className="atelier-menu"
          aria-labelledby="menu-title"
          onCancel={() => setOpen(false)}
        >
          <header>
            <Brand dark />
            <button aria-label="Close menu" onClick={() => setOpen(false)} autoFocus>
              <X size={25} />
            </button>
          </header>
          <h2 className="sr-only" id="menu-title">
            Explore ActionHarbor
          </h2>
          <nav aria-label="Mobile website navigation">
            {links.map(([href, title], i) => (
              <Link
                key={href}
                href={href}
                className="menu-chapter"
                onClick={() => {
                  if (href.includes('#')) setOpen(false);
                }}
              >
                <small>0{i + 1}</small>
                <span>{title}</span>
                <ArrowUpRight />
              </Link>
            ))}
            <Link className="menu-chapter menu-signin" href="/login">
              Sign in to your workspace
              <ArrowUpRight size={20} />
            </Link>
          </nav>
          <footer>
            Every customer request.
            <br />
            <em>Resolved with control.</em>
          </footer>
        </dialog>
      )}
    </>
  );
}
