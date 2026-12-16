# FormBridge API Specification

## Status

Draft contract for V1.0. Only `GET /v1/health` is implemented in the current foundation.

## Base path

`/v1`

The production hostname will be selected during deployment. Client websites must read the endpoint from environment/configuration rather than hardcoding provider URLs.

## Public endpoints

| Method | Path | Purpose | Initial status |
|---|---|---|---|
| GET | `/v1/health` | Service liveness | Implemented |
| POST | `/v1/submissions` | Create a submission | Planned |
| OPTIONS | `/v1/submissions` | CORS preflight | Planned |

There will be no public endpoint for listing or reading private submissions.

## Planned submission request

Content type: `application/json`

Required fields:

| Field | Type | Constraints |
|---|---|---|
| `name` | string | 2–80 characters after normalization |
| `email` | string | Valid email syntax; max 254 characters |
| `subject` | string | 3–120 characters |
| `message` | string | 10–5,000 characters |
| `website` | string | Honeypot; must be empty |

The request body will have a strict size limit. The initial target is 16 KiB; it will be confirmed against actual encoding and validation behaviour.

A Turnstile token will also be required when bot protection is enabled. It will be verified server-side and must never be treated as proof solely because the browser supplied it.

## Idempotency

Clients will send an `Idempotency-Key` header for each logical submission. The server will scope keys appropriately, store outcomes for a documented retention window, and return the prior outcome for a repeated request rather than creating another submission.

The exact key format, maximum length, conflict behaviour, and retention window will be finalized before implementing the endpoint.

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

The implementation will use stable machine-readable codes for malformed requests, validation failures, spam verification failures, rate limits, idempotency conflicts, provider unavailability, and internal errors. Responses must not disclose secrets, stack traces, provider credentials, or private submission data.

## CORS

CORS will use an explicit allowlist of configured website origins. It is a browser access policy, not authentication or abuse prevention. Non-browser clients can call public endpoints directly and must be handled by independent server-side controls.
