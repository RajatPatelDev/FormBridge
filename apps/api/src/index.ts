import { createCorsHeaders, getAllowedOrigins, isOriginAllowed, type CorsEnvironment } from "./lib/cors";
import { errorResponse, successResponse } from "./lib/http";
import { MAX_REQUEST_BYTES, validateSubmission } from "./lib/validation";

const API_VERSION = "1.0";

interface Env extends CorsEnvironment {}

function withHeaders(response: Response, additionalHeaders: Headers): Response {
  const headers = new Headers(response.headers);
  additionalHeaders.forEach((value, key) => headers.set(key, value));

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

async function handleSubmission(request: Request): Promise<Response> {
  const mediaType = request.headers.get("content-type")
    ?.split(";")[0]
    ?.trim()
    .toLowerCase();

  if (mediaType !== "application/json") {
    return errorResponse(
      415,
      "UNSUPPORTED_MEDIA_TYPE",
      "Content-Type must be application/json."
    );
  }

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

  let bytes: ArrayBuffer;
  try {
    bytes = await request.arrayBuffer();
  } catch {
    return errorResponse(400, "INVALID_REQUEST_BODY", "The request body could not be read.");
  }

  if (bytes.byteLength > MAX_REQUEST_BYTES) {
    return errorResponse(413, "PAYLOAD_TOO_LARGE", "The request body exceeds the allowed size.");
  }

  let decodedBody: string;
  try {
    decodedBody = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return errorResponse(400, "INVALID_ENCODING", "The request body must use valid UTF-8.");
  }

  let payload: unknown;
  try {
    payload = JSON.parse(decodedBody);
  } catch {
    return errorResponse(400, "INVALID_JSON", "The request body must contain valid JSON.");
  }

  const validation = validateSubmission(payload);

  if (!validation.success) {
    const fields = Object.fromEntries(
      validation.issues.map((issue) => [issue.field, issue.message])
    );

    return errorResponse(
      422,
      "VALIDATION_ERROR",
      "Please check the submitted information.",
      fields
    );
  }

  // Deliberately do not return a success response here. A submission is only
  // accepted after a configured provider confirms durable storage. Provider
  // adapters are introduced in later milestones.
  return errorResponse(
    503,
    "PROVIDER_NOT_CONFIGURED",
    "The submission service is not configured yet."
  );
}

export default {
  async fetch(request: Request, environment: Env = {}): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get("origin");
    const allowedOrigins = getAllowedOrigins(environment);

    if (!isOriginAllowed(origin, allowedOrigins)) {
      return errorResponse(
        403,
        "ORIGIN_NOT_ALLOWED",
        "This website is not allowed to use the API."
      );
    }

    const corsHeaders = createCorsHeaders(origin);

    if (url.pathname === "/v1/submissions" && request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders
      });
    }

    if (url.pathname === "/v1/health" && request.method === "GET") {
      return withHeaders(
        successResponse(
          {
            service: "formbridge-api",
            status: "ok"
          },
          200
        ),
        corsHeaders
      );
    }

    if (url.pathname === "/v1/submissions" && request.method === "POST") {
      return withHeaders(await handleSubmission(request), corsHeaders);
    }

    if (url.pathname === "/v1/submissions") {
      return withHeaders(
        errorResponse(405, "METHOD_NOT_ALLOWED", "This HTTP method is not supported for this endpoint."),
        corsHeaders
      );
    }

    return withHeaders(
      errorResponse(404, "NOT_FOUND", "The requested resource was not found."),
      corsHeaders
    );
  }
};
