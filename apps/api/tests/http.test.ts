import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import type { Database } from '../src/database/client.js';
import type { WorkflowRuntime } from '../src/workflows/runtime.js';
function fixture(role = 'support_agent') {
  const runtime = { process: vi.fn(), inspect: vi.fn() } as unknown as WorkflowRuntime;
  const db = {
    auth: {
      getUser: vi.fn(async (token: string) => ({
        data: { user: token === 'valid' ? { id: 'a0000000-0000-4000-8000-000000000001' } : null },
        error: null,
      })),
    },
    from: vi.fn(() => {
      const filters: Record<string, string> = {};
      const query = {
        select: () => query,
        eq: (key: string, value: string) => {
          filters[key] = value;
          return query;
        },
        maybeSingle: async () => ({
          data:
            filters.organization_id === '10000000-0000-4000-8000-000000000001' ? { role } : null,
          error: null,
        }),
      };
      return query;
    }),
  } as unknown as Database;
  return { app: createApp(db, runtime, 'http://localhost:3000'), runtime, db };
}
describe('Express security boundary (mocked identity service)', () => {
  it('provides an explicit simulated-mode health response', async () => {
    const { app } = fixture();
    const response = await request(app).get('/api/v1/health');
    expect(response.status).toBe(200);
    expect(response.body.data.paymentMode).toBe('simulated');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
  });
  it('requires authentication for data routes', async () => {
    const { app } = fixture();
    expect((await request(app).get('/api/v1/orders')).status).toBe(401);
  });
  it('rejects invalid tokens before organization access', async () => {
    const { app, db } = fixture();
    expect(
      (await request(app).get('/api/v1/orders').set('Authorization', 'Bearer forged')).status,
    ).toBe(401);
    expect(db.from).not.toHaveBeenCalled();
  });
  it('rejects forged organization scope', async () => {
    const { app } = fixture();
    const response = await request(app)
      .get('/api/v1/orders')
      .set('Authorization', 'Bearer valid')
      .set('X-Organization-Id', '10000000-0000-4000-8000-000000000099');
    expect(response.status).toBe(403);
  });
  it('validates organization identifiers', async () => {
    const { app } = fixture();
    expect(
      (
        await request(app)
          .get('/api/v1/orders')
          .set('Authorization', 'Bearer valid')
          .set('X-Organization-Id', 'bad')
      ).status,
    ).toBe(400);
  });
  it('does not let support agents approve operations', async () => {
    const { app, runtime } = fixture();
    const response = await request(app)
      .post('/api/v1/approvals/a0000000-0000-4000-8000-000000000005/approve')
      .set('Authorization', 'Bearer valid')
      .set('X-Organization-Id', '10000000-0000-4000-8000-000000000001')
      .send({ reason: 'I approve' });
    expect(response.status).toBe(403);
    expect(runtime.process).not.toHaveBeenCalled();
  });
  it('rejects unknown route paths consistently', async () => {
    const { app } = fixture();
    const response = await request(app).get('/missing');
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });
  it('limits CORS to the configured web origin', async () => {
    const { app } = fixture();
    const response = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'https://attacker.example');
    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:3000');
  });
});
