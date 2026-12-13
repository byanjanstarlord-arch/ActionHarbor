import { createBrowserClient } from '@supabase/ssr';
let instance: ReturnType<typeof createBrowserClient> | undefined;
export function browserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key)
    throw new Error(
      'Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to apps/web/.env.local.',
    );
  instance ??= createBrowserClient(url, key);
  return instance;
}
