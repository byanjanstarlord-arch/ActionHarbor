'use client';
import { useEffect, useState } from 'react';
import { browserClient } from '@/lib/supabase';
import { Brand } from '@/components/brand';
import { ErrorNotice, Loading } from '@/components/ui';
export default function Callback() {
  const [error, setError] = useState('');
  useEffect(() => {
    const finish = async () => {
      try {
        const url = new URL(window.location.href);
        const code = url.searchParams.get('code');
        if (!code)
          throw new Error('This authentication link is missing its code. Request a new link.');
        const result = await browserClient().auth.exchangeCodeForSession(code);
        if (result.error) throw result.error;
        window.location.replace(
          url.searchParams.get('next') === '/reset-password' ? '/reset-password' : '/dashboard',
        );
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not complete sign in.');
      }
    };
    void finish();
  }, []);
  return (
    <main className="setup-screen">
      <Brand />
      <h1>Finishing your sign in</h1>
      {error ? <ErrorNotice message={error} /> : <Loading />}
    </main>
  );
}
