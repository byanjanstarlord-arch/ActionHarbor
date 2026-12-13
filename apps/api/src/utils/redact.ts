const secretKey =
  /password|authorization|token|secret|api.?key|cookie|email|phone|message|description|reason|input|prompt/i;
export function redact(value: unknown, depth = 0): unknown {
  if (depth > 6) return '[truncated]';
  if (Array.isArray(value)) return value.slice(0, 50).map((v) => redact(v, depth + 1));
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [
        k,
        secretKey.test(k) ? '[redacted]' : redact(v, depth + 1),
      ]),
    );
  if (typeof value === 'string')
    return value
      .replace(/Bearer\s+\S+/gi, '[credential]')
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
      .slice(0, 400);
  return value;
}
