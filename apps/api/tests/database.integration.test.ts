import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { PostgresSaver } from '@langchain/langgraph-checkpoint-postgres';
import { defaultRules, type Proposal } from '@actionharbor/shared';
import { serviceClient, type Database } from '../src/database/client.js';
import { WorkflowRuntime } from '../src/workflows/runtime.js';
import type { Planner } from '../src/agents/providers.js';

// Opt-in only: creates isolated fixtures in an explicitly selected development Supabase.
describe.skipIf(process.env.RUN_DATABASE_TESTS !== '1')(
  'Supabase/PostgreSQL operational integration',
  () => {
    let db: Database;
    let pool: pg.Pool;
    let admin: string;
    let customerUser: string;
    let support: string;
    const org = randomUUID(),
      otherOrg = randomUUID(),
      customer = randomUUID(),
      otherCustomer = randomUUID();
    const siblingCustomer = randomUUID();
    const schema = 'test_checkpoints_' + randomUUID().replaceAll('-', '');
    const createdUsers: string[] = [];
    const actorArgs = () => ({ p_org: org, p_actor: customerUser });
    async function rpc<T = Record<string, unknown>>(
      name: string,
      args: Record<string, unknown>,
    ): Promise<T> {
      const result = await db.rpc(name, args);
      if (result.error) throw new Error(result.error.message);
      return result.data as T;
    }
    async function makeOrder(
      total = 200000,
      fulfillment = 'delivered',
      cust = customer,
      workspace = org,
    ) {
      const id = randomUUID();
      await pool.query(
        "insert into public.orders(id,organization_id,customer_id,order_number,total_minor,payment_status,fulfillment_status,delivery_date) values($1,$2,$3,$4,$5,'paid',$6,now()-interval '3 days')",
        [id, workspace, cust, 'TEST-' + id.slice(0, 8), total, fulfillment],
      );
      return id;
    }
    async function prepared(orderId: string, amount = 200000, action = 'refund') {
      const owner = randomUUID(),
        run = randomUUID(),
        conversation = randomUUID();
      await pool.query(
        'insert into public.conversations(id,organization_id,customer_id) values($1,$2,$3)',
        [conversation, org, customer],
      );
      await pool.query(
        "insert into public.agent_runs(id,organization_id,conversation_id,customer_id,actor_id,request_id,status,current_node,input,lease_owner,lease_until) values($1,$2,$3,$4,$5,$6,'POLICY_CHECK','policy','{}',$7,now()+interval '5 minutes')",
        [run, org, conversation, customer, customerUser, randomUUID(), owner],
      );
      const operation = await rpc('prepare_operation', {
        ...actorArgs(),
        p_run: run,
        p_order: orderId,
        p_action: action,
        p_amount: amount,
        p_reason: 'Integration test request',
        p_damaged: false,
      });
      return { operation, run, owner };
    }
    async function ready(run: string) {
      await pool.query("update public.agent_runs set status='EXECUTING' where id=$1", [run]);
    }
    beforeAll(async () => {
      if (
        !process.env.SUPABASE_URL ||
        !process.env.SUPABASE_SERVICE_ROLE_KEY ||
        !process.env.SUPABASE_DB_URL
      )
        throw new Error('Database tests require all three server Supabase variables.');
      db = serviceClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
      pool = new pg.Pool({ connectionString: process.env.SUPABASE_DB_URL, max: 6 });
      for (const name of ['admin', 'customer', 'support']) {
        const result = await db.auth.admin.createUser({
          email: `${name}-${schema}@example.test`,
          password: randomUUID() + 'Aa1!',
          email_confirm: true,
        });
        if (result.error) throw result.error;
        createdUsers.push(result.data.user.id);
      }
      [admin, customerUser, support] = createdUsers as [string, string, string];
      await pool.query(
        'insert into public.organizations(id,name,slug,settings) values($1,$2,$2,$3),($4,$5,$5,$3)',
        [
          org,
          'test-' + org,
          JSON.stringify({ integrationFixture: true }),
          otherOrg,
          'test-' + otherOrg,
        ],
      );
      await pool.query(
        "insert into public.organization_members(organization_id,user_id,role) values($1,$2,'org_admin'),($1,$3,'customer'),($1,$4,'support_agent')",
        [org, admin, customerUser, support],
      );
      await pool.query(
        'insert into public.customers(id,organization_id,user_id,name,email) values($1,$2,$3,$4,$5),($6,$7,null,$4,$8)',
        [
          customer,
          org,
          customerUser,
          'Test Customer',
          `customer-${schema}@example.test`,
          otherCustomer,
          otherOrg,
          `other-${schema}@example.test`,
        ],
      );
      await pool.query(
        'insert into public.policies(organization_id,name,rules,created_by) values($1,$2,$3,$4)',
        [org, 'Test policy', defaultRules, admin],
      );
      await pool.query(`CREATE SCHEMA "${schema}"`);
      await new PostgresSaver(pool, undefined, { schema }).setup();
    }, 60000);
    afterAll(async () => {
      if (!pool) return;
      // Only generated fixture organizations are eligible for cleanup.
      const check = await pool.query(
        "select id from public.organizations where id=any($1::uuid[]) and settings->>'integrationFixture'='true'",
        [[org, otherOrg]],
      );
      if (check.rowCount) {
        const ids = check.rows.map((r) => String(r.id));
        const tables = [
          'approval_requests',
          'refund_transactions',
          'cancellation_records',
          'idempotency_keys',
          'operation_requests',
          'notifications',
          'support_tickets',
          'messages',
          'agent_events',
          'agent_runs',
          'conversations',
          'order_items',
          'orders',
          'products',
          'policy_versions',
          'policies',
          'audit_logs',
          'evaluation_runs',
          'organization_members',
          'customers',
        ];
        for (const table of tables)
          await pool.query(`DELETE FROM public.${table} WHERE organization_id=ANY($1::uuid[])`, [
            ids,
          ]);
        await pool.query('delete from public.organizations where id=any($1::uuid[])', [ids]);
      }
      await pool.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      for (const id of createdUsers) await db.auth.admin.deleteUser(id);
      await pool.end();
    }, 60000);
    it('atomically executes a small refund once under concurrent retries', async () => {
      const id = await makeOrder();
      const { operation, run, owner } = await prepared(id);
      expect((operation.policy_result as Record<string, unknown>).decision).toBe('ALLOW');
      await ready(run);
      const args = { ...actorArgs(), p_operation: operation.id, p_owner: owner };
      const results = await Promise.all([
        rpc('execute_operation', args),
        rpc('execute_operation', args),
      ]);
      expect(results[0].transactionId).toBe(results[1].transactionId);
      const count = await pool.query(
        'select count(*)::int as count from public.refund_transactions where order_id=$1',
        [id],
      );
      expect(count.rows[0].count).toBe(1);
      expect(results[0].simulated).toBe(true);
    });
    it('cannot bypass high-value approval with natural language', async () => {
      const { operation, run, owner } = await prepared(await makeOrder(2500000), 2500000);
      await ready(run);
      await expect(
        rpc('execute_operation', { ...actorArgs(), p_operation: operation.id, p_owner: owner }),
      ).rejects.toThrow('APPROVAL_REQUIRED');
    });
    it('does not let a support agent approve', async () => {
      const { operation } = await prepared(await makeOrder(2500000), 2500000);
      const approval = await pool.query(
        'select id from public.approval_requests where resource_id=$1',
        [operation.id],
      );
      await expect(
        rpc('decide_approval', {
          p_org: org,
          p_actor: support,
          p_id: approval.rows[0].id,
          p_decision: 'approved',
          p_reason: 'Unauthorized approval',
        }),
      ).rejects.toThrow('FORBIDDEN');
    });
    it('rejects foreign orders and cross-organization operation IDs', async () => {
      const foreign = await makeOrder(200000, 'delivered', otherCustomer, otherOrg);
      await expect(prepared(foreign)).rejects.toThrow('NOT_FOUND');
      const { operation, owner } = await prepared(await makeOrder());
      await expect(
        rpc('execute_operation', {
          p_org: otherOrg,
          p_actor: customerUser,
          p_operation: operation.id,
          p_owner: owner,
        }),
      ).rejects.toThrow('NOT_FOUND');
    });
    it('denies excessive amounts and shipped cancellation requests', async () => {
      const excessive = await prepared(await makeOrder(), 5000000);
      expect((excessive.operation.policy_result as Record<string, unknown>).decision).toBe('DENY');
      const cancel = await prepared(await makeOrder(200000, 'shipped'), 200000, 'cancel');
      expect((cancel.operation.policy_result as Record<string, unknown>).decision).toBe('DENY');
    });
    it('executes an eligible cancellation exactly once', async () => {
      const id = await makeOrder(200000, 'unfulfilled');
      const { operation, run, owner } = await prepared(id, 200000, 'cancel');
      await ready(run);
      await rpc('execute_operation', { ...actorArgs(), p_operation: operation.id, p_owner: owner });
      const row = await pool.query('select fulfillment_status from public.orders where id=$1', [
        id,
      ]);
      expect(row.rows[0].fulfillment_status).toBe('cancelled');
    });
    it('enforces customer isolation through actual PostgreSQL RLS', async () => {
      await pool.query(
        'insert into public.customers(id,organization_id,name,email) values($1,$2,$3,$4)',
        [siblingCustomer, org, 'Sibling customer', `sibling-${schema}@example.test`],
      );
      await makeOrder(200000, 'delivered', siblingCustomer, org);
      await expect(
        prepared(await makeOrder(200000, 'delivered', siblingCustomer, org)),
      ).rejects.toThrow('NOT_FOUND');
      const connection = await pool.connect();
      try {
        await connection.query('BEGIN');
        await connection.query('SET LOCAL ROLE authenticated');
        await connection.query("select set_config('request.jwt.claims',$1,true)", [
          JSON.stringify({ sub: customerUser, role: 'authenticated' }),
        ]);
        const rows = await connection.query(
          'select organization_id,customer_id from public.orders',
        );
        expect(rows.rowCount).toBeGreaterThan(0);
        expect(
          rows.rows.every((r) => r.organization_id === org && r.customer_id === customer),
        ).toBe(true);
        await expect(
          connection.query('select public.execute_operation($1,$2,$3,$4)', [
            org,
            customerUser,
            randomUUID(),
            randomUUID(),
          ]),
        ).rejects.toThrow(/permission denied/i);
      } finally {
        await connection.query('ROLLBACK');
        connection.release();
      }
    });
    it('persists approval interrupts and resumes with a fresh runtime and checkpointer', async () => {
      const orderId = await makeOrder(2500000);
      const row = await pool.query('select order_number from public.orders where id=$1', [orderId]);
      const proposal: Proposal = {
        tool: 'draft_refund',
        orderNumber: row.rows[0].order_number,
        amountMinor: 2500000,
        reason: 'High-value damaged item',
        damaged: true,
      };
      const run = await rpc('enqueue_action_run', {
        ...actorArgs(),
        p_order: orderId,
        p_request: randomUUID(),
        p_input: { message: 'Please refund my damaged item', directProposal: proposal },
      });
      const planner: Planner = {
        plan: async () => {
          throw new Error('Direct requests must not need an AI call.');
        },
      };
      const first = new WorkflowRuntime(
        db,
        planner,
        new PostgresSaver(pool, undefined, { schema }),
      );
      await first.process(String(run.id));
      const paused = await pool.query('select status from public.agent_runs where id=$1', [run.id]);
      expect(paused.rows[0].status).toBe('PENDING_APPROVAL');
      const a = await pool.query('select id from public.approval_requests where workflow_id=$1', [
        run.id,
      ]);
      await rpc('decide_approval', {
        p_org: org,
        p_actor: admin,
        p_id: a.rows[0].id,
        p_decision: 'approved',
        p_reason: 'Evidence reviewed',
      });
      const second = new WorkflowRuntime(
        db,
        planner,
        new PostgresSaver(pool, undefined, { schema }),
      );
      await second.process(String(run.id));
      const completed = await pool.query(
        'select status,completed_at from public.agent_runs where id=$1',
        [run.id],
      );
      expect(completed.rows[0].status).toBe('COMPLETED');
      expect(completed.rows[0].completed_at).toBeTruthy();
      const count = await pool.query(
        'select count(*)::int as count from public.refund_transactions where order_id=$1',
        [orderId],
      );
      expect(count.rows[0].count).toBe(1);
      await second.process(String(run.id));
      const again = await pool.query(
        'select count(*)::int as count from public.refund_transactions where order_id=$1',
        [orderId],
      );
      expect(again.rows[0].count).toBe(1);
    }, 60000);
    it('escalates provider failure without performing a sensitive action', async () => {
      const conversation = randomUUID();
      await pool.query(
        'insert into public.conversations(id,organization_id,customer_id) values($1,$2,$3)',
        [conversation, org, customer],
      );
      const run = await rpc('enqueue_run', {
        ...actorArgs(),
        p_conversation: conversation,
        p_request: randomUUID(),
        p_input: { message: 'Help with my order' },
      });
      await new WorkflowRuntime(
        db,
        {
          plan: async () => {
            throw new Error('Providers unavailable');
          },
        },
        new PostgresSaver(pool, undefined, { schema }),
      ).process(String(run.id));
      const row = await pool.query('select status from public.agent_runs where id=$1', [run.id]);
      expect(row.rows[0].status).toBe('ESCALATED');
      const ops = await pool.query(
        'select count(*)::int as count from public.operation_requests where workflow_id=$1',
        [run.id],
      );
      expect(ops.rows[0].count).toBe(0);
    });
  },
);
