import { z } from 'zod';
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  WEB_ORIGIN: z.url(),
  SUPABASE_URL: z.url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
  SUPABASE_DB_URL: z.string().startsWith('postgres'),
  CHECKPOINT_DATABASE_SCHEMA: z
    .string()
    .regex(/^[a-z][a-z0-9_]*$/)
    .default('checkpoints'),
  AI_PROVIDER: z.enum(['gemini', 'openrouter']).default('gemini'),
  AI_MODEL: z.string().min(1),
  GEMINI_API_KEY: z.string().optional(),
  OPENROUTER_API_KEY: z.string().optional(),
  AI_FALLBACK_PROVIDER: z.enum(['gemini', 'openrouter', '']).optional(),
  AI_FALLBACK_MODEL: z.string().optional(),
  AI_TIMEOUT_MS: z.coerce.number().min(1000).max(60000).default(20000),
  AI_RETRIES: z.coerce.number().int().min(0).max(2).default(1),
});
export type Env = z.infer<typeof schema>;
export function readEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = schema.safeParse(source);
  if (!parsed.success)
    throw new Error(
      `Configure the API environment (.env): ${parsed.error.issues.map((i) => i.path.join('.') + ': ' + i.message).join('; ')}`,
    );
  const e = parsed.data;
  const key = e.AI_PROVIDER === 'gemini' ? e.GEMINI_API_KEY : e.OPENROUTER_API_KEY;
  if (!key)
    throw new Error(
      `Configure ${e.AI_PROVIDER === 'gemini' ? 'GEMINI_API_KEY' : 'OPENROUTER_API_KEY'} for the selected provider.`,
    );
  if (
    e.AI_FALLBACK_PROVIDER &&
    (!e.AI_FALLBACK_MODEL ||
      !(e.AI_FALLBACK_PROVIDER === 'gemini' ? e.GEMINI_API_KEY : e.OPENROUTER_API_KEY))
  )
    throw new Error('Fallback requires its model and API key.');
  if (e.NODE_ENV === 'production' && !e.WEB_ORIGIN.startsWith('https://'))
    throw new Error('WEB_ORIGIN must use HTTPS in production.');
  return e;
}
