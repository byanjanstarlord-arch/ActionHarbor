import { PostgresSaver } from '@langchain/langgraph-checkpoint-postgres';
import pg from 'pg';
import { readEnv } from './config/env.js';
import { serviceClient } from './database/client.js';
import { ProviderPlanner } from './agents/providers.js';
import { WorkflowRuntime } from './workflows/runtime.js';
export async function bootstrap() {
  const env = readEnv();
  const db = serviceClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
  const pool = new pg.Pool({
    connectionString: env.SUPABASE_DB_URL,
    max: 8,
    connectionTimeoutMillis: 10000,
  });
  const checkpointer = new PostgresSaver(pool, undefined, {
    schema: env.CHECKPOINT_DATABASE_SCHEMA,
  });
  // Initialization is an explicit deployment command, not an automatic schema mutation.
  await pool.query(`SELECT 1 FROM "${env.CHECKPOINT_DATABASE_SCHEMA}".checkpoints LIMIT 1`);
  const check = await db.from('organizations').select('id').limit(1);
  if (check.error)
    throw new Error(
      'Supabase connectivity failed. Apply migrations and verify server credentials.',
    );
  const runtime = new WorkflowRuntime(db, new ProviderPlanner(env), checkpointer);
  return { env, db, pool, runtime };
}
