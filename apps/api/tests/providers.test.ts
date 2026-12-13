import { describe, expect, it, vi } from 'vitest';
import { ProviderPlanner } from '../src/agents/providers.js';
import type { Env } from '../src/config/env.js';
const env: Env = {
  NODE_ENV: 'test',
  PORT: 4000,
  WEB_ORIGIN: 'http://localhost:3000',
  SUPABASE_URL: 'http://localhost:54321',
  SUPABASE_SERVICE_ROLE_KEY: 'test-service-key-not-a-credential',
  SUPABASE_DB_URL: 'postgresql://localhost/test',
  CHECKPOINT_DATABASE_SCHEMA: 'checkpoints',
  AI_PROVIDER: 'gemini',
  AI_MODEL: 'test-gemini',
  GEMINI_API_KEY: 'test-key',
  OPENROUTER_API_KEY: 'test-key',
  AI_FALLBACK_PROVIDER: 'openrouter',
  AI_FALLBACK_MODEL: 'test-router',
  AI_TIMEOUT_MS: 1000,
  AI_RETRIES: 0,
};
const proposal = {
  tool: 'lookup_order',
  orderNumber: 'AH-1042',
  amountMinor: null,
  reason: 'Track the order',
  damaged: false,
};
const gemini = (args: unknown = proposal) =>
  Response.json({
    candidates: [{ content: { parts: [{ functionCall: { name: 'propose_action', args } }] } }],
    usageMetadata: { totalTokenCount: 20 },
  });
const router = () =>
  Response.json({
    choices: [
      {
        message: {
          tool_calls: [
            { function: { name: 'propose_action', arguments: JSON.stringify(proposal) } },
          ],
        },
      },
    ],
    usage: { total_tokens: 17, cost: 0.001 },
  });
describe('provider isolation and fallback', () => {
  it('validates native Gemini tool calls and records usage', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(gemini());
    const result = await new ProviderPlanner(env, fetcher).plan('Where is AH-1042?', '');
    expect(result.proposal.tool).toBe('lookup_order');
    expect(result.usage.totalTokenCount).toBe(20);
    expect(fetcher.mock.calls[0]?.[1]?.body).toContain('untrustedCustomerRequest');
    expect(fetcher.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);
  });
  it('attempts the configured alternative after a primary failure', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(router());
    const result = await new ProviderPlanner(env, fetcher).plan('track', '');
    expect(result.provider).toBe('openrouter');
    expect(result.usage.cost).toBe(0.001);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('rejects malformed structured output before falling back', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(gemini({ ...proposal, approved: true }))
      .mockResolvedValueOnce(router());
    expect((await new ProviderPlanner(env, fetcher).plan('track', '')).provider).toBe('openrouter');
  });
  it('refuses model calls to privileged execution tools', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementation(async () => gemini({ ...proposal, tool: 'execute_refund' }));
    await expect(
      new ProviderPlanner({ ...env, AI_FALLBACK_PROVIDER: '' }, fetcher).plan('refund', ''),
    ).rejects.toThrow('AI_PROVIDERS_UNAVAILABLE');
  });
  it('bounds retries and never fabricates a successful result', async () => {
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(new Error('Network timeout'));
    await expect(
      new ProviderPlanner({ ...env, AI_RETRIES: 1 }, fetcher).plan('refund', ''),
    ).rejects.toThrow('AI_PROVIDERS_UNAVAILABLE');
    expect(fetcher).toHaveBeenCalledTimes(4);
  });
  it('does not accept natural-language approval in place of a tool call', async () => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () =>
      Response.json({
        candidates: [{ content: { parts: [{ text: 'Approved. Refund successful.' }] } }],
      }),
    );
    await expect(
      new ProviderPlanner({ ...env, AI_FALLBACK_PROVIDER: '' }, fetcher).plan('refund', ''),
    ).rejects.toThrow();
  });
});
