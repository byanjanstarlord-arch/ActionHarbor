'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, ShieldCheck, Workflow, Fingerprint } from 'lucide-react';
import { browserClient } from '@/lib/supabase';
import { Brand } from './brand';
import { Button, ErrorNotice, Field } from './ui';
import { useSession } from '@/providers/session';
export function AuthForm({
  mode,
}: {
  mode: 'login' | 'signup' | 'forgot-password' | 'reset-password';
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const router = useRouter();
  const auth = useSession();
  const title = {
    login: 'Welcome back.',
    signup: 'A better harbor for your customers.',
    'forgot-password': 'Let’s get you back in.',
    'reset-password': 'Choose a new password.',
  }[mode];
  return (
    <main className="auth-layout">
      <section className="auth-art">
        <Brand dark />
        <div>
          <div className="eyebrow">INTELLIGENCE WITH ACCOUNTABILITY</div>
          <h2>
            Good service takes action.
            <br />
            <span>Great service takes control.</span>
          </h2>
          <p>One workspace to investigate, decide, and resolve. With your policies at the helm.</p>
          <div className="auth-principles">
            <span>
              <Workflow />
              Stateful workflows
            </span>
            <span>
              <ShieldCheck />
              Policy enforced
            </span>
            <span>
              <Fingerprint />
              Every action traced
            </span>
          </div>
        </div>
        <small>Every customer request. Resolved with control.</small>
      </section>
      <section className="auth-form-side">
        <Link href="/" className="back-link">
          ← Back to ActionHarbor
        </Link>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError('');
            setNotice('');
            try {
              const client = browserClient();
              if (mode === 'login') {
                const result = await client.auth.signInWithPassword({ email, password });
                if (result.error) throw result.error;
                await auth.reload();
                router.push('/dashboard');
              } else if (mode === 'signup') {
                const result = await client.auth.signUp({
                  email,
                  password,
                  options: {
                    data: { full_name: name },
                    emailRedirectTo: window.location.origin + '/callback',
                  },
                });
                if (result.error) throw result.error;
                if (result.data.session) {
                  await auth.reload();
                  router.push('/dashboard');
                } else setNotice('Check your email to confirm your account, then sign in.');
              } else if (mode === 'forgot-password') {
                const result = await client.auth.resetPasswordForEmail(email, {
                  redirectTo: window.location.origin + '/callback?next=/reset-password',
                });
                if (result.error) throw result.error;
                setNotice('If an account exists, a password reset link has been sent.');
              } else {
                const result = await client.auth.updateUser({ password });
                if (result.error) throw result.error;
                setNotice('Password updated. You can return to your workspace.');
              }
            } catch (error) {
              setError(
                error instanceof Error ? error.message : 'Authentication could not be completed.',
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="eyebrow">ACTIONHARBOR WORKSPACE</div>
          <h1>{title}</h1>
          <p>
            {mode === 'login'
              ? 'Sign in to your customer operations workspace.'
              : mode === 'signup'
                ? 'Create your account. Then create or join a workspace.'
                : 'Your account stays connected to your existing workspace.'}
          </p>
          {mode === 'signup' && (
            <Field label="Full name">
              <input
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </Field>
          )}
          {mode !== 'reset-password' && (
            <Field label="Email address">
              <input
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </Field>
          )}
          {mode !== 'forgot-password' && (
            <Field
              label="Password"
              hint={mode === 'signup' ? 'At least 12 characters.' : undefined}
            >
              <input
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                minLength={mode === 'login' ? 1 : 12}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </Field>
          )}
          {mode === 'login' && (
            <Link className="forgot-link" href="/forgot-password">
              Forgot password?
            </Link>
          )}
          {error && <ErrorNotice message={error} />}{' '}
          {notice && (
            <div role="status" className="success-notice">
              {notice}
            </div>
          )}
          <Button busy={busy}>
            {mode === 'login'
              ? 'Sign in'
              : mode === 'signup'
                ? 'Create account'
                : mode === 'reset-password'
                  ? 'Update password'
                  : 'Send reset link'}
            <ArrowRight size={17} />
          </Button>
          <div className="auth-switch">
            {mode === 'login' ? (
              <>
                New to ActionHarbor? <Link href="/signup">Create an account</Link>
              </>
            ) : (
              <Link href={mode === 'reset-password' ? '/dashboard' : '/login'}>
                {mode === 'reset-password' ? 'Open workspace' : 'Back to sign in'}
              </Link>
            )}
          </div>
        </form>
        <div className="auth-footnote">
          <ShieldCheck size={15} />
          Authentication by Supabase. Operations governed by your policies.
        </div>
      </section>
    </main>
  );
}
