import { createCorsHeaders, getAllowedOrigins, isOriginAllowed, type CorsEnvironment } from "./lib/cors";
import { errorResponse, successResponse } from "./lib/http";
import { MAX_REQUEST_BYTES, validateSubmission } from "./lib/validation";

/** Public API version returned in every normalized response. */
const API_VERSION = "1.0";

/**
 * Cloudflare Worker bindings and environment variables used by the API.
 * ALLOWED_ORIGINS is a comma-separated list of exact browser origins.
 */
interface Env extends CorsEnvironment {}

/**
 * Adds headers without changing the response body or status.
 * A new Response is needed because response headers are immutable after creation.
 */
function withHeaders(response: Response, additionalHeaders: Headers): Response {
  const headers = new Headers(response.headers);
  additionalHeaders.forEach((value, key) => headers.set(key, value));

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

/**
 * Handles POST /v1/submissions up to the provider-persistence boundary.
 * It must not report success until a provider confirms durable storage.
 */
async function handleSubmission(request: Request): Promise<Response> {
  // Split content type at ";" so JSON with charset parameters is accepted,
  // while lookalike media types such as application/jsonp are rejected.
  const mediaType = request.headers.get("content-type")
    ?.split(";")[0]
    ?.trim()
    .toLowerCase();

  if (mediaType !== "application/json") {
    return errorResponse(415, "UNSUPPORTED_MEDIA_TYPE", "Content-Type must be application/json.");
  }

  // Content-Length is an early rejection optimization. It is not sufficient
  // alone because clients may omit it, so actual bytes are checked below too.
  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null) {
    const parsedLength = Number(declaredLength);

    if (!Number.isSafeInteger(parsedLength) || parsedLength < 0) {
      return errorResponse(400, "INVALID_CONTENT_LENGTH", "Invalid Content-Length header.");
    }

    if (parsedLength > MAX_REQUEST_BYTES) {
      return errorResponse(413, "PAYLOAD_TOO_LARGE", "The request body exceeds the allowed size.");
    }
  }

  // Measure bytes rather than JavaScript characters: UTF-8 characters can
  // occupy multiple bytes. This also enforces the limit when Content-Length
  // is absent or inaccurate.
  let bytes: ArrayBuffer;
  try {
    bytes = await request.arrayBuffer();
  } catch {
    return errorResponse(400, "INVALID_REQUEST_BODY", "The request body could not be read.");
  }

  if (bytes.byteLength > MAX_REQUEST_BYTES) {
    return errorResponse(413, "PAYLOAD_TOO_LARGE", "The request body exceeds the allowed size.");
  }

  // fatal:true rejects malformed UTF-8 instead of silently replacing invalid
  // byte sequences with the Unicode replacement character.
  let decodedBody: string;
  try {
    decodedBody = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return errorResponse(400, "INVALID_ENCODING", "The request body must use valid UTF-8.");
  }

  // JSON.parse may return any JSON value. Keep it as unknown until the
  // validation module proves that it has the expected object and field shape.
  let payload: unknown;
  try {
    payload = JSON.parse(decodedBody);
  } catch {
    return errorResponse(400, "INVALID_JSON", "The request body must contain valid JSON.");
  }

  const validation = validateSubmission(payload);

  if (!validation.success) {
    // Convert issue list into the public API's field -> message response shape.
    const fields = Object.fromEntries(
      validation.issues.map((issue) => [issue.field, issue.message])
    );

    return errorResponse(422, "VALIDATION_ERROR", "Please check the submitted information.", fields);
  }

  // The validated fields and honeypot signal will be consumed by spam controls
  // and provider adapters in later milestones. Do not acknowledge storage yet.
  return errorResponse(503, "PROVIDER_NOT_CONFIGURED", "The submission service is not configured yet.");
}

/**
 * Cloudflare Worker entry point. Every incoming HTTP request reaches fetch().
 * It applies the browser-origin policy, routes method/path combinations, and
 * returns the common API response format.
 */
export default {
  async fetch(request: Request, environment: Env = {}): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get("origin");
    const allowedOrigins = getAllowedOrigins(environment);

    // CORS is a browser access policy, not authentication. Requests without
    // Origin (for example curl) are not authenticated by this check.
    if (!isOriginAllowed(origin, allowedOrigins)) {
      return errorResponse(403, "ORIGIN_NOT_ALLOWED", "This website is not allowed to use the API.");
    }

    const corsHeaders = createCorsHeaders(origin);

    // Browsers send OPTIONS before certain cross-origin requests. Answer the
    // preflight without attempting to process a contact submission.
    if (url.pathname === "/v1/submissions" && request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (url.pathname === "/v1/health" && request.method === "GET") {
      return withHeaders(successResponse({ service: "formbridge-api", status: "ok" }, 200), corsHeaders);
    }

    if (url.pathname === "/v1/submissions" && request.method === "POST") {
      return withHeaders(await handleSubmission(request), corsHeaders);
    }

    // The route exists, but the caller used an unsupported HTTP method.
    if (url.pathname === "/v1/submissions") {
      return withHeaders(errorResponse(405, "METHOD_NOT_ALLOWED", "This HTTP method is not supported for this endpoint."), corsHeaders);
    }

    // Unknown paths receive a generic response without internal route details.
    return withHeaders(errorResponse(404, "NOT_FOUND", "The requested resource was not found."), corsHeaders);
  }
};
