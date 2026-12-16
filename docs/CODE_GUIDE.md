# FormBridge Code Guide

This document is the learning companion for the source code. It explains what each file is responsible for, why it exists, how its functions work, and how requests move through the application.

> **Living document:** Update this guide whenever code, configuration, tests, architecture, or behaviour changes. Keep it aligned with the current implementation, not just the original plan.

## 1. Project overview

FormBridge is a provider-independent form submission API. A website sends a submission to one stable Cloudflare Worker endpoint. The Worker validates the request and, in later milestones, routes it to the administrator-selected provider:

- Google Apps Script + Google Sheets + Google MailApp.
- Cloudflare D1 + Resend.

Mode 1 (one active provider) is the initial operating mode. Mode 2 (primary provider with controlled fallback) is a future capability.

The current code is an early foundation. The health endpoint and request-validation pipeline exist, but durable storage, email delivery, authentication, Turnstile, rate limiting, idempotency, and admin configuration are not yet complete. A valid submission currently returns 503 rather than pretending it was stored.

## 2. Request lifecycle

For a POST request to /v1/submissions, the current Worker follows this sequence:

1. Read the URL and Origin header.
2. Parse the configured origin allowlist.
3. Reject a browser Origin that is not allowlisted.
4. Answer OPTIONS preflight requests.
5. Check the Content-Type is application/json.
6. Check the declared Content-Length when supplied.
7. Read the actual request bytes and enforce the 16 KiB limit.
8. Decode bytes as strict UTF-8.
9. Parse JSON.
10. Validate the object and each supported field.
11. Return 422 with field details if validation fails.
12. Return 503 PROVIDER_NOT_CONFIGURED if validation succeeds but no durable provider is connected.

The final 503 is intentional. The API must only return an accepted response after durable persistence has been confirmed.

## 3. Source-code guide

### 3.1 apps/api/src/index.ts — Worker entry point and router

**Purpose:** This is the application entry point configured in wrangler.jsonc. Cloudflare calls the exported fetch function for each incoming HTTP request.

**Imports**
- cors.ts provides origin parsing, allowlist checks, and CORS response headers.
- http.ts creates consistent success and error responses.
- validation.ts provides the body-size constant and submission validator.

**Env**
- Describes the Worker environment values currently needed by the router.
- It currently extends CorsEnvironment, which contains ALLOWED_ORIGINS.
- Later milestones will add typed D1 bindings and other environment configuration.

**withHeaders(response, additionalHeaders)**
- Copies the response's existing headers.
- Adds or replaces the supplied headers.
- Constructs a new Response because response headers are immutable after a Response is created.
- Preserves the response body, status, and status text.

**handleSubmission(request)**
- Checks the media type exactly, allowing parameters such as charset but rejecting lookalikes.
- Checks Content-Length early when it is present.
- Reads the actual body as bytes and enforces MAX_REQUEST_BYTES independently of Content-Length.
- Uses TextDecoder with fatal UTF-8 handling to reject malformed byte sequences.
- Parses JSON inside a try/catch because malformed JSON throws.
- Passes the result as unknown to validateSubmission; parsed JSON is not automatically a valid application object.
- Converts validation issues into a field-to-message object.
- Returns 503 after successful validation because provider persistence has not been implemented.

**fetch(request, environment)**
- Is the Worker request handler.
- Builds a URL from request.url to inspect the path.
- Reads the Origin header and configured allowlist.
- Rejects disallowed browser origins.
- Routes OPTIONS /v1/submissions to the CORS preflight response.
- Routes GET /v1/health to the liveness response.
- Routes POST /v1/submissions to handleSubmission.
- Returns 405 for unsupported methods on the submissions route.
- Returns 404 for unknown paths.

**Important learning point:** Routing, request parsing, validation, persistence, and notification are separate responsibilities. The entry point coordinates them; it should not become a giant file containing every provider implementation.

### 3.2 apps/api/src/lib/http.ts — Response factory

**Purpose:** Ensures endpoints return one consistent JSON envelope and common headers.

**API_VERSION**
- Centralizes the response API version used by this module.

**successResponse<T>(data, status, headers)**
- Builds an ApiSuccess<T> object.
- The generic T allows different routes to return different data types while retaining a shared envelope.
- Adds an ISO timestamp and API version.
- Serializes the object as JSON and creates a Response.

**errorResponse(status, code, message, fields, headers)**
- Builds the ApiError envelope.
- Adds field-level details only when provided.
- Uses stable machine-readable error codes so clients can react without parsing human-readable messages.

**createJsonHeaders(additional)**
- Starts with caller-supplied headers, such as CORS.
- Sets JSON content type, no-store caching, and nosniff.
- Centralizes headers so routes do not implement them inconsistently.

### 3.3 apps/api/src/lib/validation.ts — Runtime validation

**Purpose:** Converts untrusted JSON values into a normalized SubmissionInput or a list of validation problems.

**MAX_REQUEST_BYTES**
- Defines a 16 KiB request body ceiling.
- The Worker checks the actual byte length before parsing JSON.

**ValidatedSubmission**
- Contains normalized contact fields and a honeypot signal.
- The honeypot is not part of the persisted SubmissionInput.

**ValidationIssue**
- Represents one problem with a field and safe user-facing message.

**ValidationResult**
- A discriminated union with success true and data, or success false and issues.
- TypeScript narrows the type after checking the success property.

**EMAIL_PATTERN**
- Performs a pragmatic syntax check.
- It does not prove that a mailbox exists or can receive email.

**ALLOWED_FIELDS**
- Lists the only accepted JSON keys.
- Unknown keys are rejected instead of silently ignored.

**validateSubmission(value)**
1. Rejects null, arrays, and non-object JSON values.
2. Treats object properties as unknown until each is checked.
3. Collects unsupported field names.
4. Calls readString for each supported field.
5. Applies length and email-format rules.
6. Returns every detected issue together.
7. Returns normalized fields and whether the honeypot was filled.

**readString(input, field, issues, required)**
- Reads one property.
- Returns an empty string for an absent optional field.
- Rejects missing required fields and non-string values.
- Trims leading and trailing whitespace.
- Adds validation issues instead of throwing.

**Important limitation:** The current handler has not yet implemented the final honeypot response policy. The validator reports honeypotTriggered so the spam-control layer can decide how to process it in a later milestone.

### 3.4 apps/api/src/lib/cors.ts — Browser origin policy

**Purpose:** Controls which browser origins may read API responses through cross-origin browser requests.

**CorsEnvironment**
- Defines the ALLOWED_ORIGINS environment variable.

**getAllowedOrigins(environment)**
- Splits a comma-separated setting.
- Trims whitespace and removes empty entries.
- Returns a Set for exact origin membership checks.

**isOriginAllowed(origin, allowedOrigins)**
- Allows requests without an Origin header so command-line and server-to-server clients can use the public API.
- Requires an exact allowlist match when an Origin header exists.
- Does not authenticate the caller.

**createCorsHeaders(origin)**
- Creates Vary: Origin and the allowed methods/headers.
- Reflects the supplied origin only after the router has checked it against the allowlist.
- The router is responsible for performing that check first.

**Security distinction:** CORS is enforced by browsers. It does not stop curl, bots, or other direct HTTP clients. Rate limiting and bot protection are separate controls.

### 3.5 packages/contracts/src/index.ts — Shared TypeScript contracts

**Purpose:** Defines common data shapes so the API core and provider adapters can agree on field names and result types.

- OperationMode: single or future primary_fallback.
- ProviderId: identifies Google Apps Script or Cloudflare.
- NotificationStatus: pending, sent, or failed.
- SubmissionInput: validated user-provided contact fields.
- Submission: SubmissionInput plus server-generated ID and timestamp.
- NotificationResult: provider notification outcome.
- SubmissionResult: public accepted-submission result.
- ApiMeta: response version and optional timestamp.
- ApiSuccess<T>: generic success response envelope.
- ApiError: standardized error envelope.
- ApiResponse<T>: union of success and error response types.

**Important:** TypeScript interfaces and types disappear at runtime. They do not validate incoming HTTP JSON. That is why validation.ts is still required.

### 3.6 tests/unit/health.test.ts — Health and routing tests

**Purpose:** Verifies the Worker behaviour without deploying it to Cloudflare.

- Imports the Worker object and calls fetch with a constructed Request.
- Checks the health status, content type, cache policy, service name, status, API version, and timestamp.
- Checks an unknown path returns a normalized 404.

A unit test should check observable behaviour, not the private implementation details of a function.

### 3.7 tests/unit/submissions.test.ts — Submission request tests

**Purpose:** Exercises the request pipeline using synthetic requests and payloads.

**validPayload**
- Provides a valid baseline submission for tests.
- Individual tests override one field or header to exercise a particular condition.

**jsonRequest(body, headers)**
- Builds a Request for the submissions endpoint.
- Serializes a test object to JSON.
- Allows individual tests to add or override headers.

**Test cases**
- Non-JSON media type returns 415.
- JSONP lookalike returns 415.
- Malformed JSON returns 400.
- Invalid email returns 422 with field details.
- Valid data returns 503 until storage is configured.
- Oversized body returns 413.
- Allowlisted origin receives CORS headers.
- Non-allowlisted origin receives 403.
- Allowed OPTIONS request returns 204.

The 503 test is intentional and prevents a false success before persistence exists.

## 4. Configuration and tooling files

### package.json
- Defines the package name and pre-release version.
- Declares Node.js compatibility.
- Lists development dependencies: TypeScript, Vitest, and Wrangler.
- Defines scripts for local development, deployment, type-checking, testing, and combined checks.
- The package version is currently a development version, not a published V1.0 production release.

### tsconfig.json
- Enables strict TypeScript checking.
- Targets modern ES2022 JavaScript.
- Uses Bundler module resolution for the Worker build environment.
- Includes DOM types for Request, Response, Headers, and related web APIs.
- noUncheckedIndexedAccess and exactOptionalPropertyTypes make type checking more defensive.
- noEmit means TypeScript checks the code but does not generate JavaScript files.

### wrangler.jsonc
- Configures Cloudflare Wrangler.
- Points main to apps/api/src/index.ts.
- Sets the Worker name and compatibility date.
- workers_dev enables the workers.dev development hostname when deployed.
- D1 bindings and environment-specific configuration will be added when those components are implemented.

### .gitignore
- Excludes node_modules, build output, Wrangler local state, local environment files, and logs.
- Prevents common local-only files from being accidentally committed.

### .env.example
- Shows the shape of local environment configuration without containing real secrets.
- Never place production credentials in this file.

### .editorconfig
- Defines consistent UTF-8, LF line endings, indentation, and whitespace rules across editors.

## 5. Current response and status codes

| Status | Meaning in current implementation |
|---|---|
| 200 | Health endpoint succeeded |
| 204 | CORS preflight succeeded |
| 400 | Invalid body, content length, encoding, or JSON |
| 403 | Browser Origin is not allowlisted |
| 404 | Unknown route |
| 405 | Unsupported method on submissions route |
| 413 | Request body exceeds 16 KiB |
| 415 | Content-Type is not application/json |
| 422 | Parsed JSON failed field validation |
| 503 | Valid submission cannot be accepted because no provider is configured |

## 6. How to run and verify locally

From the repository root in PowerShell:

```powershell
npm.cmd install
npm.cmd run check
npm.cmd run dev
```

In a second terminal:

```powershell
Invoke-RestMethod http://127.0.0.1:8787/v1/health
```

The health endpoint is a liveness check only. It does not prove that Google, D1, Resend, or other external dependencies are reachable.

## 7. Learning and change-management rules

For every new source file or significant function:

1. Add a concise module-level description.
2. Explain non-obvious algorithms, security checks, and trade-offs with inline comments.
3. Prefer comments that explain why a decision exists, not comments that merely repeat the syntax.
4. Add a section here describing purpose, inputs, outputs, function behaviour, dependencies, and limitations.
5. Add or update tests for observable behaviour.
6. Update API, architecture, security, and operational documentation when behaviour changes.
7. Rerun type-checks and tests; record only results actually observed.

Avoid commenting every obvious line. Good comments teach intent and important constraints without obscuring the code.


## 3.8 .github/workflows/ci.yml — Continuous integration

**Purpose:** Run the project's automated quality checks on pushes and pull requests targeting main or feat/project-foundation.

**Workflow trigger**
- The push trigger validates commits added to the selected development branches.
- The pull_request trigger validates proposed changes before merge.
- The concurrency group cancels an older in-progress run for the same workflow/ref so obsolete checks do not consume runner time.

**Permissions**
- The workflow requests only contents: read. It does not need repository write access to install packages or run tests.

**Job: quality**
1. Checks out the repository.
2. Installs Node.js 22.
3. Uses npm's cache to speed up dependency installation.
4. Installs dependencies.
5. Runs npm run check, which runs TypeScript type-checking followed by the Vitest unit tests.

**Current reproducibility limitation:** package-lock.json has not yet been committed. The workflow temporarily uses npm install so CI can run before the lockfile is available. After the first verified local dependency installation, commit package-lock.json and change this step to npm ci. npm ci uses the exact dependency tree recorded by the lockfile and is preferred for reproducible CI.

**Security note:** Third-party GitHub Actions should be reviewed and pinned to immutable commit SHAs before treating the workflow as hardened production CI. The current workflow uses the vendor-maintained v4 major tags and is an initial CI foundation, not a complete supply-chain security policy.


## 3.9 apps/api/src/lib/turnstile.ts — Turnstile Siteverify client

**Purpose:** Verify a browser-provided Turnstile token on the server.

- The secret key is read from Worker environment bindings, never from browser input.
- The module posts the token to Cloudflare Siteverify using form-encoded data.
- It optionally validates the returned hostname and action.
- It uses a five-second timeout and fails closed when verification is unavailable.
- It returns a small typed result rather than exposing provider error details.

**Important:** This module is not yet wired into the public request route. Turnstile cannot be considered enforced until route integration, configuration, and tests are complete.

## 3.10 apps/api/src/lib/rate-limit.ts — KV-backed abuse friction

**Purpose:** Apply a per-client, fixed-window request limit using a Cloudflare KV binding.

- The client address is hashed before it is used as a KV key.
- The raw address is not persisted.
- The key includes a time window and expires automatically.
- The initial policy is five submissions per ten-minute window.

**Important consistency limitation:** Cloudflare KV is eventually consistent and read/increment/write is not atomic. Concurrent requests can exceed the threshold. This is best-effort abuse friction, not a strict security quota. For strict enforcement use a Durable Object or a dedicated rate-limiting facility. This helper is not yet wired into the route.

## 3.11 migrations/0001_control_plane.sql — Operational metadata schema

**idempotency_records**
- Stores a hash of the caller's idempotency key, a request fingerprint, processing state, cached response and expiry.
- Unique key constraint prevents two records with the same hashed key.
- Expiry index supports cleanup.
- The schema is a foundation; transactional claim/replay logic and retention cleanup still need implementation.

**admin_audit_events**
- Stores actor subject, action, target, outcome and limited metadata.
- Does not include provider secrets or submission message contents.
- The admin API and verified identity layer are not yet implemented.

## 3.12 providers/google-apps-script/Code.gs — Google provider receiver

**Purpose:** Receive signed Worker-to-Google requests, validate them again, append submissions to Google Sheets, and attempt owner email notification.

**doPost(event)**
1. Reads and bounds the raw JSON body.
2. Parses an envelope containing timestamp, nonce, signature and payload.
3. Loads the shared HMAC secret and spreadsheet ID from Script Properties.
4. Rejects stale timestamps and malformed nonce/signature values.
5. Recomputes HMAC-SHA256 over timestamp + nonce + canonical payload JSON.
6. Compares signatures using a constant-time comparison loop.
7. Uses ScriptCache and ScriptLock as best-effort replay friction.
8. Validates all submission fields again.
9. Appends the submission to Sheets before attempting email.
10. Records whether notification delivery succeeded.

**doGet()**
- Returns a minimal service identity response. It does not expose sheet contents.

**validatePayload(value)**
- Rejects arrays, unexpected keys, wrong types, and invalid field lengths.

**getOrCreateSheet(spreadsheet)**
- Creates the configured sheet and header row when absent.

**buildNotificationHtml / escapeHtml**
- Builds a notification email and escapes visitor-supplied content before inserting it into HTML.

**safeSubject**
- Removes line breaks and control characters to reduce email header injection risk.

**Security limitations requiring review**
- Apps Script web app event objects do not expose arbitrary HTTP request headers; the signature is therefore carried in a JSON envelope.
- ScriptCache replay protection is best-effort and not a durable transactional nonce store.
- The Worker-side HMAC signer and provider adapter are not yet implemented, so this receiver cannot yet be called successfully by FormBridge.
- Google account deployment, Script Properties, quotas, spreadsheet permissions, and integration tests remain pending.
