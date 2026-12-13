import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
const config = z
  .object({
    NODE_ENV: z.string().optional(),
    SUPABASE_URL: z.url(),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
    DEMO_ADMIN_EMAIL: z.email(),
    DEMO_ADMIN_PASSWORD: z.string().min(12),
    DEMO_CUSTOMER_EMAIL: z.literal('ananya@example.test'),
    DEMO_CUSTOMER_PASSWORD: z.string().min(12),
  })
  .parse(process.env);
if (config.NODE_ENV === 'production')
  throw new Error('Demo provisioning is disabled in production.');
const db = createClient(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const org = '10000000-0000-4000-8000-000000000001';
const seed = await db.from('organizations').select('settings').eq('id', org).single();
if (seed.error || !seed.data?.settings?.demo)
  throw new Error('Apply the development commerce seed before provisioning demo identities.');
async function identity(email: string, password: string) {
  const created = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (!created.error) return created.data.user.id;
  for (let page = 1; page <= 20; page++) {
    const result = await db.auth.admin.listUsers({ page, perPage: 100 });
    if (result.error) throw result.error;
    const user = result.data.users.find((u) => u.email === email);
    if (user) return user.id;
    if (result.data.users.length < 100) break;
  }
  throw new Error(
    'Could not provision the demo identity. Existing passwords are never overwritten.',
  );
}
const admin = await identity(config.DEMO_ADMIN_EMAIL, config.DEMO_ADMIN_PASSWORD);
const customer = await identity(config.DEMO_CUSTOMER_EMAIL, config.DEMO_CUSTOMER_PASSWORD);
const members = await db.from('organization_members').upsert(
  [
    { organization_id: org, user_id: admin, role: 'org_admin' },
    { organization_id: org, user_id: customer, role: 'customer' },
  ],
  { onConflict: 'organization_id,user_id' },
);
if (members.error) throw members.error;
const linked = await db
  .from('customers')
  .update({ user_id: customer })
  .eq('organization_id', org)
  .eq('email', config.DEMO_CUSTOMER_EMAIL);
if (linked.error) throw linked.error;
process.stdout.write(
  'Development demo identities linked to Harbor Supply. Passwords were not printed.\n',
);
