'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, AuthChangeEvent } from '@supabase/supabase-js';
import { browserClient } from '@/lib/supabase';
import { api } from '@/lib/api';
export interface Membership {
  organization_id: string;
  role: string;
  organizations: { name: string; slug: string; settings: Record<string, unknown> };
}
interface SessionContext {
  session: Session | null;
  memberships: Membership[];
  active: Membership | null;
  loading: boolean;
  error: string;
  reload: () => Promise<void>;
  select: (id: string) => void;
}
const Context = createContext<SessionContext>({
  session: null,
  memberships: [],
  active: null,
  loading: true,
  error: '',
  reload: async () => {},
  select: () => {},
});
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [activeId, setActiveId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const reload = useCallback(async () => {
    try {
      const client = browserClient();
      const result = await client.auth.getSession();
      setSession(result.data.session);
      if (result.data.session) {
        const me = await api<{ memberships: Membership[] }>('/me');
        setMemberships(me.memberships);
        const stored = sessionStorage.getItem('actionharbor.organization');
        const selected =
          me.memberships.find((m) => m.organization_id === stored) ?? me.memberships[0];
        if (selected) {
          setActiveId(selected.organization_id);
          sessionStorage.setItem('actionharbor.organization', selected.organization_id);
        }
      } else {
        setMemberships([]);
        setActiveId('');
      }
      setError('');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to load your session.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void reload();
    let unsubscribe = () => {};
    try {
      const { data } = browserClient().auth.onAuthStateChange(
        (event: AuthChangeEvent, current: Session | null) => {
          setSession(current);
          if (event === 'SIGNED_OUT') {
            setMemberships([]);
            setActiveId('');
          }
          if (event === 'SIGNED_IN') setTimeout(() => void reload(), 0);
        },
      );
      unsubscribe = () => data.subscription.unsubscribe();
    } catch {
      /* Configuration error is rendered by the gate. */
    }
    return unsubscribe;
  }, [reload]);
  const select = (id: string) => {
    if (memberships.some((m) => m.organization_id === id)) {
      sessionStorage.setItem('actionharbor.organization', id);
      setActiveId(id);
      window.location.reload();
    }
  };
  return (
    <Context.Provider
      value={{
        session,
        memberships,
        active: memberships.find((m) => m.organization_id === activeId) ?? null,
        loading,
        error,
        reload,
        select,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export const useSession = () => useContext(Context);
