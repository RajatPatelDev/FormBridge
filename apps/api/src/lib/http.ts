import type { ApiError, ApiSuccess } from "../../../../packages/contracts/src/index";

/** Keep the API version centralized so endpoints cannot drift apart. */
const API_VERSION = "1.0";

/**
 * Builds the standard success envelope.
 * Generic T allows different endpoint payloads while keeping one response shape.
 */
export function successResponse<T>(data: T, status = 200, headers: HeadersInit = {}): Response {
  const body: ApiSuccess<T> = {
    success: true,
    data,
    meta: { apiVersion: API_VERSION, timestamp: new Date().toISOString() }
  };

  return new Response(JSON.stringify(body), {
    status,
    headers: createJsonHeaders(headers)
  });
}

/**
 * Builds the standard error envelope.
 * Field-level details are optional; general errors remain concise.
 */
export function errorResponse(
  status: number,
  code: string,
  message: string,
  fields?: Record<string, string>,
  headers: HeadersInit = {}
): Response {
  const error: ApiError["error"] = fields ? { code, message, fields } : { code, message };
  const body: ApiError = {
    success: false,
    error,
    meta: { apiVersion: API_VERSION }
  };

  return new Response(JSON.stringify(body), {
    status,
    headers: createJsonHeaders(headers)
  });
}

/**
 * Applies headers shared by JSON responses.
 * Additional headers (such as CORS) are preserved, then required API headers
 * are set consistently in one place.
 */
function createJsonHeaders(additional: HeadersInit): Headers {
  const headers = new Headers(additional);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  return headers;
}
