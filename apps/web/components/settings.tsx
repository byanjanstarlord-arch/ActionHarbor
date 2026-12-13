'use client';
import { useState } from 'react';
import { Settings2, Users, UserRound, Bot, ShieldCheck } from 'lucide-react';
import { useData } from '@/hooks/use-data';
import { label, post, type Row } from '@/lib/api';
import { useSession } from '@/providers/session';
import { Badge, Button, Empty, ErrorNotice, Field, Loading, PageHeader, useToast } from './ui';
export function Settings() {
  const { active, session, reload } = useSession();
  const admin = ['org_admin', 'platform_owner'].includes(active?.role ?? '');
  const [tab, setTab] = useState('general');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [role, setRole] = useState('support_agent');
  const toast = useToast();
  const query = useData<Row>('/settings');
  const team = useData<Row[]>(admin ? '/settings/team' : null);
  const customers = useData<Row[]>(admin ? '/customers' : null);
  return (
    <>
      <PageHeader
        eyebrow="WORKSPACE SETTINGS"
        title="Make this harbor yours."
        description="Workspace identity, team permissions, and your account."
      />
      <div className="settings-tabs" role="tablist" aria-label="Settings">
        {[
          { id: 'general', title: 'General', icon: Settings2 },
          ...(admin ? [{ id: 'team', title: 'Team', icon: Users }] : []),
          { id: 'profile', title: 'Profile', icon: UserRound },
          ...(admin ? [{ id: 'agent', title: 'Agent configuration', icon: Bot }] : []),
        ].map(({ id, title, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => {
              setTab(id);
              setError('');
            }}
          >
            <Icon size={17} />
            {title}
          </button>
        ))}
      </div>
      {error && <ErrorNotice message={error} />}{' '}
      {query.error && <ErrorNotice message={query.error} />}{' '}
      {query.loading ? (
        <Loading />
      ) : (
        <section className="panel settings-panel" role="tabpanel">
          {tab === 'general' ? (
            <>
              <h2>Workspace identity</h2>
              <p>A recognizable home for your customer operations.</p>
              <form
                className="form-stack"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  await mutate('/settings', { name: f.get('name') }, 'PATCH');
                  await query.refresh();
                  await reload();
                }}
              >
                <Field label="Workspace name">
                  <input
                    name="name"
                    defaultValue={String((query.data?.organization as Row)?.name ?? '')}
                    minLength={3}
                    maxLength={100}
                    required
                    disabled={!admin}
                  />
                </Field>
                <Field label="Workspace ID">
                  <input value={active?.organization_id ?? ''} readOnly className="mono" />
                </Field>
                <div className="info-banner">
                  <ShieldCheck size={17} />
                  Commerce mode: simulated. No real payment processing is connected.
                </div>
                {admin && <Button busy={busy}>Save workspace</Button>}
              </form>
            </>
          ) : tab === 'profile' ? (
            <>
              <h2>Your profile</h2>
              <p>Update your display name. Your verified email is managed through Supabase Auth.</p>
              <form
                className="form-stack"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  await mutate('/profile', { fullName: f.get('fullName') }, 'PATCH');
                }}
              >
                <Field label="Display name">
                  <input
                    name="fullName"
                    defaultValue={String(session?.user.user_metadata.full_name ?? '')}
                    minLength={1}
                    maxLength={100}
                    required
                  />
                </Field>
                <Field label="Email">
                  <input readOnly value={session?.user.email ?? ''} />
                </Field>
                <Button busy={busy}>Save profile</Button>
              </form>
            </>
          ) : tab === 'team' ? (
            <>
              <h2>Team access</h2>
              <p>
                Add an existing verified account by its Supabase user ID. Customer accounts must
                match the customer’s email.
              </p>
              {team.error && <ErrorNotice message={team.error} />}
              <div className="team-list">
                {team.data?.length ? (
                  team.data.map((m) => (
                    <div key={String(m.id)}>
                      <span className="mono">{String(m.user_id)}</span>
                      <Badge>{label(m.role)}</Badge>
                    </div>
                  ))
                ) : (
                  <Empty title="No team members loaded" />
                )}
              </div>
              <form
                className="form-stack"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  await mutate('/settings/team', {
                    userId: f.get('userId'),
                    role,
                    customerId: role === 'customer' ? f.get('customerId') : undefined,
                  });
                  await team.refresh();
                }}
              >
                <Field label="Supabase user ID">
                  <input
                    name="userId"
                    required
                    placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                  />
                </Field>
                <Field label="Role">
                  <select value={role} onChange={(e) => setRole(e.target.value)}>
                    <option value="support_agent">Support agent</option>
                    <option value="org_admin">Organization admin</option>
                    <option value="customer">Customer</option>
                  </select>
                </Field>
                {role === 'customer' && (
                  <Field label="Customer identity">
                    <select name="customerId" required>
                      <option value="">Choose customer</option>
                      {customers.data?.map((c) => (
                        <option value={String(c.id)} key={String(c.id)}>
                          {String(c.name)} · {String(c.email)}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
                <Button busy={busy}>Save team access</Button>
              </form>
            </>
          ) : (
            <>
              <h2>Agent configuration</h2>
              <p>
                AI providers and secrets are configured on the Express server. No API credential is
                sent to this browser.
              </p>
              <dl className="detail-grid">
                <div>
                  <dt>Planner</dt>
                  <dd>Single LangGraph workflow</dd>
                </div>
                <div>
                  <dt>Provider support</dt>
                  <dd>Gemini / OpenRouter</dd>
                </div>
                <div>
                  <dt>Persistence</dt>
                  <dd>Supabase PostgreSQL</dd>
                </div>
                <div>
                  <dt>Authorization</dt>
                  <dd>Deterministic policy and stored approval</dd>
                </div>
              </dl>
              <div className="info-banner">
                Set AI_PROVIDER, AI_MODEL, and the matching provider key in the backend environment.
                Optional fallback uses AI_FALLBACK_PROVIDER and AI_FALLBACK_MODEL. Restart the API
                and worker after configuration changes.
              </div>
            </>
          )}
        </section>
      )}
    </>
  );
  async function mutate(path: string, body: unknown, method = 'POST') {
    setBusy(true);
    setError('');
    try {
      await post(path, body, method);
      toast('Settings saved.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save settings.');
    } finally {
      setBusy(false);
    }
  }
}
