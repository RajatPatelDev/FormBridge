# FormBridge API Specification

## Status

Draft contract for V1.0. The health endpoint and the initial request-validation pipeline are implemented. A valid submission currently returns `503 PROVIDER_NOT_CONFIGURED` because no durable storage provider is connected yet.

## Base path

`/v1`

The production hostname will be selected during deployment. Client websites must read the endpoint from environment/configuration rather than hardcoding provider URLs.

## Public endpoints

| Method | Path | Purpose | Initial status |
|---|---|---|---|
| GET | `/v1/health` | Service liveness | Implemented |
| POST | `/v1/submissions` | Validate a contact submission | Validation pipeline implemented; persistence pending |
| OPTIONS | `/v1/submissions` | CORS preflight | Implemented |

There will be no public endpoint for listing or reading private submissions.

## Submission request

Content type: `application/json`

| Field | Type | Constraints |
|---|---|---|
| `name` | string | Required, 2–80 trimmed characters |
| `email` | string | Required, basic email syntax check; max 254 characters |
| `subject` | string | Required, 3–120 trimmed characters |
| `message` | string | Required, 10–5,000 trimmed characters |
| `website` | string | Optional honeypot field; must be empty for a normal visitor |

Unknown fields are rejected. The request body is limited to 16 KiB (16,384 bytes), measured after reading the body as bytes. A declared Content-Length is checked early where present, and the actual byte count is always checked.

The email syntax check is intentionally a pragmatic format check, not proof that an address exists or can receive mail.

## Current request-processing behaviour

1. If an Origin header is present, it must exactly match an origin in the server-side `ALLOWED_ORIGINS` comma-separated setting.
2. The route checks the JSON content type.
3. The body is read with a strict byte limit.
4. UTF-8 decoding and JSON parsing are performed.
5. The JSON value must be an object with supported fields.
6. Values are trimmed and validated.
7. A valid request currently returns `503 PROVIDER_NOT_CONFIGURED` until a durable provider is implemented.

Requests without an Origin header are allowed for command-line and server-to-server use. This does not authenticate those clients. CORS is not an abuse-prevention or authorization mechanism.

## Planned bot verification

A Turnstile token will be required when bot protection is enabled. It will be verified server-side; a token supplied by the browser is not proof by itself. The honeypot is supplementary and will be handled without revealing spam-detection decisions.

## Idempotency

Clients will send an `Idempotency-Key` header for each logical submission. The server will scope keys appropriately, store outcomes for a documented retention window, and return the prior outcome for a repeated request rather than creating another submission.

Durable idempotency is not implemented yet. It must be backed by persistent storage before the submission endpoint can accept requests.

## Planned success response

HTTP `202 Accepted` only after durable storage succeeds:

```json
{
  "success": true,
  "data": {
    "submissionId": "sub_example",
    "status": "accepted",
    "notificationStatus": "pending"
  },
  "meta": {
    "apiVersion": "1.0",
    "timestamp": "2026-12-16T10:00:00.000Z"
  }
}
```

Example values are illustrative.

## Error response

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Please check the submitted information.",
    "fields": {
      "email": "Please enter a valid email address."
    }
  },
  "meta": {
    "apiVersion": "1.0"
  }
}
```

## Error categories

Implemented request errors include `UNSUPPORTED_MEDIA_TYPE`, `INVALID_CONTENT_LENGTH`, `PAYLOAD_TOO_LARGE`, `INVALID_REQUEST_BODY`, `INVALID_ENCODING`, `INVALID_JSON`, `VALIDATION_ERROR`, `ORIGIN_NOT_ALLOWED`, `METHOD_NOT_ALLOWED`, and `NOT_FOUND`.

Provider, spam verification, rate-limit, idempotency, and internal error handling will be added with their respective implementation milestones. Responses must not disclose secrets, stack traces, provider credentials, or private submission data.

## CORS

CORS uses an exact allowlist supplied through the Worker environment variable `ALLOWED_ORIGINS`, as a comma-separated list of origins (scheme + host + optional port, with no path). It allows `POST, OPTIONS` and the `Content-Type, Idempotency-Key` request headers.

CORS is a browser access policy, not authentication. Non-browser clients can call public endpoints directly and must be handled by independent server-side controls.
