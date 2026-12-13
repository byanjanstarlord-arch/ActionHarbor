'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard,
  MessagesSquare,
  Users,
  Package,
  Ticket,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  ChartNoAxesCombined,
  Bot,
  ListTree,
  Workflow,
  Wrench,
  FlaskConical,
  Settings,
  LogOut,
  Menu,
  X,
  ArrowUpRight,
  ChevronDown,
  CircleHelp,
} from 'lucide-react';
import { useSession } from '@/providers/session';
import { browserClient } from '@/lib/supabase';
import { post } from '@/lib/api';
import { Brand } from './brand';
import { WorkspaceEntrance } from './motion/workspace-entrance';
import { useDrawerFocus } from '@/hooks/use-drawer-focus';
import { Button, ErrorNotice, Field, Loading } from './ui';
const groups = [
  {
    name: 'Workspace',
    items: [
      ['/dashboard', 'Overview', LayoutDashboard],
      ['/conversations', 'Conversations', MessagesSquare],
      ['/customers', 'Customers', Users],
      ['/orders', 'Orders', Package],
      ['/tickets', 'Tickets', Ticket],
      ['/refunds', 'Refunds', RotateCcw],
    ],
  },
  {
    name: 'Control center',
    items: [
      ['/approvals', 'Approvals', ShieldCheck],
      ['/policies', 'Policies', SlidersHorizontal],
      ['/analytics', 'Analytics', ChartNoAxesCombined],
    ],
  },
  {
    name: 'Agent intelligence',
    items: [
      ['/agent', 'Agent overview', Bot],
      ['/agent/traces', 'Execution traces', ListTree],
      ['/agent/workflows', 'Workflow explorer', Workflow],
      ['/agent/tools', 'Tool registry', Wrench],
      ['/agent/evaluations', 'Safety evaluations', FlaskConical],
    ],
  },
] as const;
export function Shell({ children }: { children: React.ReactNode }) {
  const auth = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const sidebar = useRef<HTMLElement>(null);
  const [mobile, setMobile] = useState(false);
  const closeDrawer = useCallback(() => setOpen(false), []);
  useDrawerFocus(open, sidebar, closeDrawer);
  useEffect(() => {
    const media = window.matchMedia('(max-width:800px)');
    const update = () => {
      setMobile(media.matches);
      if (!media.matches) setOpen(false);
    };
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    if (!auth.loading && !auth.session && !auth.error) router.replace('/login');
  }, [auth.loading, auth.session, auth.error, router]);
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  if (auth.loading)
    return (
      <main className="setup-screen">
        <Brand />
        <Loading />
      </main>
    );
  if (auth.error)
    return (
      <main className="setup-screen">
        <Brand />
        <h1>Connect your workspace</h1>
        <p>
          ActionHarbor needs its configured authentication and API services to open operational
          records.
        </p>
        <ErrorNotice message={auth.error} retry={() => void auth.reload()} />
        <Link href="/">Return to ActionHarbor</Link>
      </main>
    );
  if (!auth.session)
    return (
      <main className="setup-screen">
        <Loading />
      </main>
    );
  if (!auth.active)
    return (
      <main className="setup-screen">
        <Brand />
        <h1>Your operations start here.</h1>
        <p>Create a workspace, or ask your administrator to add your account to an existing one.</p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              await post('/onboarding', { name });
              await auth.reload();
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Unable to create workspace.');
            } finally {
              setBusy(false);
            }
          }}
        >
          <Field label="Workspace name">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={3}
              maxLength={100}
            />
          </Field>
          {error && <ErrorNotice message={error} />}
          <Button busy={busy}>Create workspace</Button>
        </form>
        <Button variant="ghost" onClick={() => void browserClient().auth.signOut()}>
          Sign out
        </Button>
      </main>
    );
  const customer = auth.active.role === 'customer';
  const navigation = customer
    ? [
        {
          name: 'Customer portal',
          items: [
            ['/portal', 'My dashboard', LayoutDashboard],
            ['/conversations', 'Support chat', MessagesSquare],
            ['/orders', 'My orders', Package],
            ['/tickets', 'My tickets', Ticket],
            ['/refunds', 'My refunds', RotateCcw],
            ['/cancellations', 'Cancellations', ShieldCheck],
          ] as const,
        },
      ]
    : groups;
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      {open && (
        <button
          className="sidebar-scrim"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        />
      )}
      <aside
        ref={sidebar}
        id="workspace-navigation"
        className={`sidebar ${open ? 'is-open' : ''}`}
        inert={mobile && !open ? true : undefined}
      >
        <div className="sidebar-brand">
          <Brand dark />
          <button
            className="mobile-only"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
          >
            <X size={20} />
          </button>
        </div>
        <label className="workspace-switcher">
          <span className="workspace-avatar">{auth.active.organizations.name.slice(0, 1)}</span>
          <span>
            <small>WORKSPACE</small>
            <select
              aria-label="Active workspace"
              value={auth.active.organization_id}
              onChange={(e) => auth.select(e.target.value)}
            >
              {auth.memberships.map((m) => (
                <option value={m.organization_id} key={m.organization_id}>
                  {m.organizations.name}
                </option>
              ))}
            </select>
          </span>
          <ChevronDown size={14} />
        </label>
        <nav aria-label="Main navigation">
          {navigation.map((group) => (
            <div className="nav-group" key={group.name}>
              <p>{group.name}</p>
              {group.items.map(([href, title, Icon]) => (
                <Link
                  href={href}
                  key={href}
                  className={
                    pathname === href || (href !== '/agent' && pathname.startsWith(href + '/'))
                      ? 'selected'
                      : ''
                  }
                >
                  <Icon size={17} />
                  <span>{title}</span>
                  {href === '/approvals' && <span className="nav-arrow">↗</span>}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <Link href="/settings">
            <Settings size={17} />
            Settings
          </Link>
          <Link href="/features">
            <CircleHelp size={17} />
            Product guide
            <ArrowUpRight size={14} />
          </Link>
          <div className="sidebar-person">
            <span className="person-avatar">
              {auth.session.user.email?.slice(0, 1).toUpperCase()}
            </span>
            <span>
              <strong>{auth.session.user.email?.split('@')[0]}</strong>
              <small>{auth.active.role.replaceAll('_', ' ')}</small>
            </span>
            <button
              aria-label="Sign out"
              onClick={async () => {
                await browserClient().auth.signOut();
                router.replace('/login');
              }}
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
      <div className="app-main">
        <header className="topbar">
          <div>
            <button
              className="mobile-only"
              aria-label="Open navigation"
              aria-controls="workspace-navigation"
              aria-expanded={open}
              onClick={() => setOpen(true)}
            >
              <Menu size={21} />
            </button>
            <span className="breadcrumb">
              {customer ? 'Customer portal' : 'Command center'} <span>/</span>{' '}
              <strong>{pathname.split('/').filter(Boolean).at(-1)?.replaceAll('-', ' ')}</strong>
            </span>
          </div>
          <div className="topbar-right">
            <span className="simulation-label">
              <ShieldCheck size={14} />
              Simulated commerce
            </span>
            <Link href={customer ? '/conversations' : '/approvals'} className="topbar-link">
              {customer ? 'Get support' : 'Review approvals'}
              <ArrowUpRight size={14} />
            </Link>
          </div>
        </header>
        <main id="main-content" className="workspace-content" key={auth.active.organization_id}>
          <WorkspaceEntrance>{children}</WorkspaceEntrance>
        </main>
        <footer className="app-footer">
          Every customer request. Resolved with control.
          <span>ActionHarbor · All payment operations are simulated.</span>
        </footer>
      </div>
    </div>
  );
}
