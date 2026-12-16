/**
 * Best-effort per-client rate limiting using a Cloudflare KV binding.
 *
 * KV is eventually consistent, so this is an abuse-friction control rather
 * than a strict financial/security quota. For strict atomic limits, use a
 * Durable Object or a dedicated rate-limiting product and test its semantics.
 */
export interface RateLimitEnvironment {
  RATE_LIMIT_KV?: KVNamespace;
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

const WINDOW_SECONDS = 600;
const MAX_REQUESTS = 5;

/**
 * Uses a short-lived KV counter per hashed client address. The address itself
 * is never written to KV. Missing KV configuration fails closed for submission
 * processing rather than silently disabling a required security control.
 */
export async function checkRateLimit(
  clientAddress: string | null,
  environment: RateLimitEnvironment,
  now = Date.now()
): Promise<RateLimitDecision> {
  const kv = environment.RATE_LIMIT_KV;
  if (!kv || !clientAddress) {
    return { allowed: false, remaining: 0, resetAt: Math.ceil(now / 1000) + WINDOW_SECONDS };
  }

  const window = Math.floor(now / (WINDOW_SECONDS * 1000));
  const resetAt = (window + 1) * WINDOW_SECONDS;
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(clientAddress)
  );
  const fingerprint = Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  const key = `submit:${window}:${fingerprint}`;

  const current = Number(await kv.get(key) ?? "0");
  const next = current + 1;
  await kv.put(key, String(next), { expirationTtl: WINDOW_SECONDS + 60 });

  return {
    allowed: next <= MAX_REQUESTS,
    remaining: Math.max(0, MAX_REQUESTS - next),
    resetAt
  };
}
