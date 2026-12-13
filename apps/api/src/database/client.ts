import { createClient } from '@supabase/supabase-js';
export function serviceClient(url: string, key: string) {
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
    db: { schema: 'public' },
  });
}
export type Database = ReturnType<typeof serviceClient>;
