import { browserClient } from './supabase';
export const apiBase = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const { data } = await browserClient().auth.getSession();
  if (!data.session) throw new ApiError(401, 'Sign in to continue.');
  const response = await fetch(apiBase + path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${data.session.access_token}`,
      'X-Organization-Id': sessionStorage.getItem('actionharbor.organization') ?? '',
      ...options.headers,
    },
    cache: 'no-store',
  });
  const body = (await response.json()) as { data: T; error?: { message: string } };
  if (!response.ok)
    throw new ApiError(
      response.status,
      body.error?.message ?? 'The request could not be completed.',
    );
  return body.data;
}
export function post<T>(path: string, body: unknown, method = 'POST') {
  return api<T>(path, { method, body: JSON.stringify(body) });
}
export type Row = Record<string, unknown>;
export const label = (value: unknown) => String(value ?? '—').replaceAll('_', ' ');
export const shortId = (value: unknown) => String(value ?? '').slice(0, 8);
export const date = (value: unknown) =>
  value
    ? new Date(String(value)).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
    : '—';
