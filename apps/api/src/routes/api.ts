import { Router } from 'express';
import { z } from 'zod';
import {
  uuid,
  conversationSchema,
  messageSchema,
  ticketSchema,
  refundSchema,
  cancelSchema,
  decisionSchema,
  policySchema,
  isAdmin,
} from '@actionharbor/shared';
import type { Database } from '../database/client.js';
import type { WorkflowRuntime } from '../workflows/runtime.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { AppError, databaseError } from '../utils/errors.js';
import { Operations } from '../services/operations.js';
import { toolRegistry } from '../tools/registry.js';
import { safetyEvaluation } from '../evaluations/suite.js';
export function apiRouter(db: Database, runtime: WorkflowRuntime) {
  const router = Router();
  const operations = new Operations(runtime);
  router.get('/health', (_req, res) =>
    res.json({ data: { status: 'ok', service: 'actionharbor-api', paymentMode: 'simulated' } }),
  );
  router.use(authenticate(db));
  router.get('/me', async (req, res) => {
    const { data, error } = await db
      .from('organization_members')
      .select('organization_id,role,status,organizations(name,slug,settings)')
      .eq('user_id', req.authUserId)
      .eq('status', 'active');
    if (error) databaseError(error);
    const profile = await db
      .from('profiles')
      .select('full_name,avatar_url')
      .eq('id', req.authUserId)
      .maybeSingle();
    if (profile.error) databaseError(profile.error);
    res.json({ data: { userId: req.authUserId, profile: profile.data, memberships: data } });
  });
  router.post('/onboarding', async (req, res) => {
    const body = z
      .object({ name: z.string().trim().min(3).max(100) })
      .strict()
      .parse(req.body);
    const { data, error } = await db.rpc('onboard_workspace', {
      p_actor: req.authUserId,
      p_name: body.name,
    });
    if (error) databaseError(error);
    res.status(201).json({ data: { organizationId: data } });
  });
  router.use(authorize(db));
  router.get('/dashboard/overview', async (req, res) =>
    res.json({ data: await req.repo.rpc('dashboard_metrics', {}) }),
  );
  const resources = {
    conversations: 'conversations',
    customers: 'customers',
    orders: 'orders',
    tickets: 'support_tickets',
    refunds: 'refund_requests',
    cancellations: 'cancellation_requests',
    approvals: 'approval_requests',
    policies: 'policies',
    'agent/runs': 'agent_runs',
    'agent/evaluations': 'evaluation_runs',
    notifications: 'notifications',
    'settings/team': 'organization_members',
  };
  for (const [path, table] of Object.entries(resources)) {
    router.get(`/${path}`, async (req, res) => {
      if (path === 'settings/team') req.repo.requireAdmin();
      const query = z
        .object({
          page: z.coerce.number().int().min(0).max(10000).default(0),
          limit: z.coerce.number().int().min(1).max(100).default(100),
          status: z.string().max(40).optional(),
        })
        .strict()
        .parse(req.query);
      const filters: Record<string, string> = {};
      if (query.status) filters.status = query.status;
      const data = await req.repo.list(table, filters, query.page, query.limit);
      res.json({
        data,
        meta: { page: query.page, limit: query.limit, hasMore: data.length === query.limit },
      });
    });
  }
  for (const [path, table] of Object.entries({
    conversations: 'conversations',
    customers: 'customers',
    orders: 'orders',
    tickets: 'support_tickets',
    refunds: 'refund_requests',
    cancellations: 'cancellation_requests',
    approvals: 'approval_requests',
    'agent/runs': 'agent_runs',
  })) {
    router.get(`/${path}/:id`, async (req, res) =>
      res.json({ data: await req.repo.one(table, uuid.parse(req.params.id)) }),
    );
  }
  router.get('/customers/:id/history', async (req, res) => {
    const id = uuid.parse(req.params.id);
    await req.repo.one('customers', id);
    const [orders, tickets, refunds, conversations] = await Promise.all([
      req.repo.list('orders', { customer_id: id }),
      req.repo.list('support_tickets', { customer_id: id }),
      req.repo.list('refund_requests', { customer_id: id }),
      req.repo.list('conversations', { customer_id: id }),
    ]);
    res.json({ data: { orders, tickets, refunds, conversations } });
  });
  router.get('/orders/:id/history', async (req, res) => {
    const id = uuid.parse(req.params.id);
    await req.repo.one('orders', id);
    const [refunds, cancellations] = await Promise.all([
      req.repo.list('refund_requests', { order_id: id }),
      req.repo.list('cancellation_requests', { order_id: id }),
    ]);
    res.json({ data: { refunds, cancellations } });
  });
  router.post('/conversations', async (req, res) => {
    const body = conversationSchema.parse(req.body);
    const customerId = await req.repo.customer(body.customerId);
    res
      .status(201)
      .json({ data: await req.repo.insert('conversations', { customer_id: customerId }) });
  });
  router.get('/conversations/:id/messages', async (req, res) =>
    res.json({ data: await req.repo.messages(uuid.parse(req.params.id)) }),
  );
  router.post('/conversations/:id/messages', async (req, res) => {
    const body = messageSchema.parse(req.body);
    res.status(202).json({
      data: await operations.message(
        req.repo,
        uuid.parse(req.params.id),
        body.requestId,
        body.message,
      ),
    });
  });
  router.post('/tickets', async (req, res) => {
    const body = ticketSchema.parse(req.body);
    const customerId = await req.repo.customer(body.customerId);
    if (body.conversationId) {
      const c = await req.repo.one('conversations', body.conversationId);
      if (c.customer_id !== customerId)
        throw new AppError(404, 'NOT_FOUND', 'Conversation not found.');
    }
    const ticket = await req.repo.insert('support_tickets', {
      customer_id: customerId,
      conversation_id: body.conversationId ?? null,
      subject: body.subject,
      description: body.description,
      category: body.category,
      priority: body.priority,
    });
    await req.repo.audit('ticket_created', String(ticket.id));
    res.status(201).json({ data: ticket });
  });
  router.patch('/tickets/:id', async (req, res) => {
    req.repo.requireStaff();
    const id = uuid.parse(req.params.id);
    await req.repo.one('support_tickets', id);
    const body = z
      .object({
        status: z.enum(['open', 'in_progress', 'resolved']),
        resolutionNotes: z.string().max(6000),
        assignedTo: uuid.nullable(),
      })
      .strict()
      .parse(req.body);
    if (body.assignedTo) {
      const member = await db
        .from('organization_members')
        .select('role')
        .eq('organization_id', req.actor.organizationId)
        .eq('user_id', body.assignedTo)
        .eq('status', 'active')
        .single();
      if (member.error || !member.data || member.data.role === 'customer')
        throw new AppError(400, 'INVALID_ASSIGNEE', 'Choose an active staff member.');
    }
    const { data, error } = await db
      .from('support_tickets')
      .update({
        status: body.status,
        resolution_notes: body.resolutionNotes,
        assigned_to: body.assignedTo,
        updated_at: new Date().toISOString(),
      })
      .eq('organization_id', req.actor.organizationId)
      .eq('id', id)
      .select()
      .single();
    if (error) databaseError(error);
    await req.repo.audit('ticket_updated', id, { status: body.status });
    res.json({ data });
  });
  router.post('/refunds', async (req, res) => {
    const b = refundSchema.parse(req.body);
    res.status(202).json({
      data: await operations.request(
        req.repo,
        b.orderId,
        b.requestId,
        'refund',
        b.reason,
        b.amountMinor,
        b.damaged,
      ),
    });
  });
  router.post('/cancellations', async (req, res) => {
    const b = cancelSchema.parse(req.body);
    res.status(202).json({
      data: await operations.request(req.repo, b.orderId, b.requestId, 'cancel', b.reason),
    });
  });
  for (const decision of ['approve', 'reject'] as const)
    router.post(`/approvals/:id/${decision}`, async (req, res) => {
      req.repo.requireAdmin();
      const body = decisionSchema.parse(req.body);
      const data = await req.repo.rpc('decide_approval', {
        p_id: uuid.parse(req.params.id),
        p_decision: decision === 'approve' ? 'approved' : 'rejected',
        p_reason: body.reason,
      });
      void runtime.process(String(data.workflow_id)).catch(() => {
        /* Durable recovery retries. */
      });
      res.json({ data });
    });
  router.post('/policies', async (req, res) => {
    req.repo.requireAdmin();
    const b = policySchema.parse(req.body);
    res.status(201).json({
      data: await req.repo.rpc('save_policy', {
        p_id: null,
        p_name: b.name,
        p_rules: b.rules,
        p_active: b.active,
        p_expected: b.expectedVersion,
      }),
    });
  });
  router.patch('/policies/:id', async (req, res) => {
    req.repo.requireAdmin();
    const b = policySchema.parse(req.body);
    res.json({
      data: await req.repo.rpc('save_policy', {
        p_id: uuid.parse(req.params.id),
        p_name: b.name,
        p_rules: b.rules,
        p_active: b.active,
        p_expected: b.expectedVersion,
      }),
    });
  });
  router.get('/policies/:id/versions', async (req, res) => {
    req.repo.requireAdmin();
    res.json({
      data: await req.repo.list('policy_versions', { policy_id: uuid.parse(req.params.id) }),
    });
  });
  router.get('/agent/tools', async (req, res) => {
    req.repo.requireStaff();
    res.json({ data: toolRegistry });
  });
  router.get('/agent/runs/:id/events', async (req, res) => {
    req.repo.requireStaff();
    const id = uuid.parse(req.params.id);
    await req.repo.one('agent_runs', id);
    res.json({
      data: (await req.repo.list('agent_events', { agent_run_id: id }, 0, 100)).reverse(),
    });
  });
  router.get('/agent/runs/:id/checkpoint', async (req, res) => {
    req.repo.requireStaff();
    res.json({ data: await runtime.inspect(req.repo, uuid.parse(req.params.id)) });
  });
  router.post('/agent/runs/:id/retry', async (req, res) => {
    req.repo.requireAdmin();
    const id = uuid.parse(req.params.id);
    const run = await req.repo.one('agent_runs', id);
    if (run.completed_at) throw new AppError(409, 'TERMINAL_RUN', 'This run has finished.');
    await req.repo.audit('workflow_retry_requested', id);
    void runtime.process(id);
    res.status(202).json({ data: { runId: id, status: 'retry_requested' } });
  });
  router.post('/agent/evaluations', async (req, res) => {
    req.repo.requireAdmin();
    z.object({}).strict().parse(req.body);
    const result = safetyEvaluation();
    res.status(201).json({ data: await req.repo.insert('evaluation_runs', result) });
  });
  router.get('/settings', async (req, res) => {
    const { data, error } = await db
      .from('organizations')
      .select('id,name,slug,settings')
      .eq('id', req.actor.organizationId)
      .single();
    if (error) databaseError(error);
    res.json({
      data: {
        organization: data,
        role: req.actor.role,
        paymentMode: 'simulated',
        agent: { policyControlled: true, durableCheckpoints: true },
      },
    });
  });
  router.patch('/settings', async (req, res) => {
    req.repo.requireAdmin();
    const body = z
      .object({ name: z.string().trim().min(3).max(100) })
      .strict()
      .parse(req.body);
    const { data, error } = await db
      .from('organizations')
      .update({ name: body.name, updated_at: new Date().toISOString() })
      .eq('id', req.actor.organizationId)
      .select('id,name,slug,settings')
      .single();
    if (error) databaseError(error);
    await req.repo.audit('workspace_updated', req.actor.organizationId);
    res.json({ data });
  });
  router.patch('/profile', async (req, res) => {
    const b = z
      .object({ fullName: z.string().trim().min(1).max(100) })
      .strict()
      .parse(req.body);
    const { error } = await db.from('profiles').upsert({
      id: req.actor.userId,
      full_name: b.fullName,
      updated_at: new Date().toISOString(),
    });
    if (error) databaseError(error);
    res.json({ data: { fullName: b.fullName } });
  });
  router.post('/settings/team', async (req, res) => {
    req.repo.requireAdmin();
    const b = z
      .object({
        userId: uuid,
        role: z.enum(['org_admin', 'support_agent', 'customer']),
        customerId: uuid.optional(),
      })
      .strict()
      .parse(req.body);
    const user = await db.auth.admin.getUserById(b.userId);
    if (user.error || !user.data.user)
      throw new AppError(404, 'USER_NOT_FOUND', 'The user must sign up first.');
    if (b.userId === req.actor.userId)
      throw new AppError(
        400,
        'SELF_CHANGE',
        'Use a different administrator to change your own membership.',
      );
    if (b.role === 'customer') {
      if (!b.customerId)
        throw new AppError(400, 'CUSTOMER_REQUIRED', 'Choose the customer account.');
      const customer = await req.repo.one('customers', b.customerId);
      if (String(customer.email).toLowerCase() !== user.data.user.email?.toLowerCase())
        throw new AppError(
          400,
          'EMAIL_MISMATCH',
          'The verified account email must match the customer email.',
        );
      if (!user.data.user.email_confirmed_at)
        throw new AppError(400, 'EMAIL_UNVERIFIED', 'The account email must be verified.');
      const linked = await db
        .from('customers')
        .update({ user_id: b.userId })
        .eq('organization_id', req.actor.organizationId)
        .eq('id', b.customerId);
      if (linked.error) databaseError(linked.error);
    }
    const { data, error } = await db
      .from('organization_members')
      .upsert(
        {
          organization_id: req.actor.organizationId,
          user_id: b.userId,
          role: b.role,
          status: 'active',
        },
        { onConflict: 'organization_id,user_id' },
      )
      .select()
      .single();
    if (error) databaseError(error);
    await req.repo.audit('member_updated', String(data.id), { role: b.role });
    res.status(201).json({ data });
  });
  router.post('/customers', async (req, res) => {
    req.repo.requireAdmin();
    const b = z
      .object({
        name: z.string().min(2).max(100),
        email: z.email(),
        phone: z.string().max(30).optional(),
      })
      .strict()
      .parse(req.body);
    const customer = await req.repo.insert('customers', {
      name: b.name,
      email: b.email.toLowerCase(),
      phone: b.phone ?? null,
    });
    await req.repo.audit('customer_created', String(customer.id));
    res.status(201).json({ data: customer });
  });
  router.post('/storage/sign', async (req, res) => {
    const b = z
      .object({
        bucket: z.enum(['customer-attachments', 'policy-documents', 'reports']),
        customerId: uuid.optional(),
        filename: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,100}$/),
        mode: z.enum(['upload', 'download']),
      })
      .strict()
      .parse(req.body);
    let prefix = req.actor.organizationId;
    if (b.bucket === 'customer-attachments') prefix += `/${await req.repo.customer(b.customerId)}`;
    else if (!isAdmin(req.actor.role))
      throw new AppError(403, 'FORBIDDEN', 'Administrator access is required.');
    const path = `${prefix}/${b.filename}`;
    const result =
      b.mode === 'upload'
        ? await db.storage.from(b.bucket).createSignedUploadUrl(path)
        : await db.storage.from(b.bucket).createSignedUrl(path, 60);
    if (result.error) throw new AppError(503, 'STORAGE_ERROR', 'Could not authorize file access.');
    await req.repo.audit('storage_' + b.mode, req.actor.organizationId, { bucket: b.bucket, path });
    res.json({ data: result.data });
  });
  return router;
}
