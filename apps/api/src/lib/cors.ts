export interface CorsEnvironment {
  ALLOWED_ORIGINS?: string;
}

export function getAllowedOrigins(environment: CorsEnvironment): Set<string> {
  return new Set(
    (environment.ALLOWED_ORIGINS ?? "")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean)
  );
}

export function isOriginAllowed(
  origin: string | null,
  allowedOrigins: Set<string>
): boolean {
  // Requests without an Origin header include command-line and server-to-server
  // clients. CORS does not authenticate these clients.
  if (origin === null) {
    return true;
  }

  return allowedOrigins.has(origin);
}

export function createCorsHeaders(origin: string | null): Headers {
  const headers = new Headers({
    "Vary": "Origin"
  });

  if (origin !== null) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    headers.set(
      "Access-Control-Allow-Headers",
      "Content-Type, Idempotency-Key"
    );
    headers.set("Access-Control-Max-Age", "600");
  }

  return headers;
}
