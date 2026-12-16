/**
 * Worker environment setting for browser-origin policy.
 * Configure ALLOWED_ORIGINS as comma-separated exact origins (scheme + host).
 */
export interface CorsEnvironment {
  ALLOWED_ORIGINS?: string;
}

/**
 * Converts the setting into a Set for exact membership checks.
 * Splitting, trimming, and filtering allow a simple comma-separated config.
 */
export function getAllowedOrigins(environment: CorsEnvironment): Set<string> {
  return new Set(
    (environment.ALLOWED_ORIGINS ?? "")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean)
  );
}

/**
 * Checks whether a browser Origin is configured.
 * Missing Origin is allowed for tools/server clients, but this is not
 * authentication and does not prevent direct requests to public endpoints.
 */
export function isOriginAllowed(origin: string | null, allowedOrigins: Set<string>): boolean {
  if (origin === null) return true;
  return allowedOrigins.has(origin);
}

/**
 * Builds CORS headers for an origin already approved by isOriginAllowed.
 * Never call this with an arbitrary untrusted origin before checking the allowlist.
 */
export function createCorsHeaders(origin: string | null): Headers {
  const headers = new Headers({ "Vary": "Origin" });

  if (origin !== null) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type, Idempotency-Key");
    headers.set("Access-Control-Max-Age", "600");
  }

  return headers;
}
