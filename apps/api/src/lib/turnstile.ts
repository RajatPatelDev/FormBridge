/**
 * Server-side Cloudflare Turnstile verification.
 *
 * A browser token is untrusted until Siteverify accepts it. This module also
 * checks the expected hostname and action to prevent using a token minted for
 * a different site or interaction.
 */
export interface TurnstileEnvironment {
  TURNSTILE_SECRET_KEY?: string;
  TURNSTILE_EXPECTED_HOSTNAME?: string;
  TURNSTILE_EXPECTED_ACTION?: string;
}

interface SiteverifyResponse {
  success: boolean;
  hostname?: string;
  action?: string;
  "error-codes"?: string[];
}

export type TurnstileResult =
  | { success: true }
  | { success: false; reason: "not_configured" | "missing_token" | "rejected" | "unavailable" };

/**
 * Verifies a visitor token with Cloudflare's Siteverify endpoint.
 * Fail-closed behaviour is used when a secret is configured: network errors
 * or malformed provider responses never silently bypass bot verification.
 */
export async function verifyTurnstile(
  token: string | undefined,
  remoteIp: string | null,
  environment: TurnstileEnvironment,
  fetcher: typeof fetch = fetch
): Promise<TurnstileResult> {
  const secret = environment.TURNSTILE_SECRET_KEY;
  if (!secret) return { success: false, reason: "not_configured" };
  if (!token || token.length > 2048) return { success: false, reason: "missing_token" };

  const body = new URLSearchParams({ secret, response: token });
  if (remoteIp) body.set("remoteip", remoteIp);

  try {
    const response = await fetcher("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(5000)
    });

    if (!response.ok) return { success: false, reason: "unavailable" };

    const result = await response.json() as SiteverifyResponse;
    if (!result.success) return { success: false, reason: "rejected" };

    if (environment.TURNSTILE_EXPECTED_HOSTNAME &&
        result.hostname !== environment.TURNSTILE_EXPECTED_HOSTNAME) {
      return { success: false, reason: "rejected" };
    }

    if (environment.TURNSTILE_EXPECTED_ACTION &&
        result.action !== environment.TURNSTILE_EXPECTED_ACTION) {
      return { success: false, reason: "rejected" };
    }

    return { success: true };
  } catch {
    return { success: false, reason: "unavailable" };
  }
}
