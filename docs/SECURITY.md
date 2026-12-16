# Security Model

## Security status

This document defines implementation requirements. It does not certify the current repository as secure or production-ready. Security controls will be added and verified incrementally.

## Secrets management

- Never commit API keys, tokens, private keys, signing secrets, or production environment files.
- Use Cloudflare Worker Secrets for gateway-side credentials.
- Use Google Apps Script Properties for Apps Script-side credentials.
- Keep local secret files ignored by Git.
- Rotate credentials after suspected exposure and document the rotation procedure.

## Public API

- Enforce method, content-type, request-size, and schema constraints server-side.
- Verify Turnstile tokens server-side, including hostname/action where configured.
- Use a honeypot only as a supplementary signal.
- Apply rate and abuse controls; do not treat CORS as a security boundary.
- Avoid logging form contents, full email addresses, or verification tokens.
- Return generic internal errors without stack traces or provider details.

## Administrator access

- Protect admin routes with Cloudflare Access.
- Validate Access JWT signature, issuer, audience, and expiry at the Worker.
- Apply authorization checks to every admin operation.
- Require revalidation and explicit confirmation before changing the active provider.
- Audit provider configuration changes without storing secrets in audit records.

## Google provider

- Authenticate Worker-to-Apps-Script requests with a documented HMAC scheme.
- Include a timestamp and unique request identifier.
- Reject invalid signatures, expired requests, and replayed requests.
- Compare signatures in constant time where supported.
- Validate the payload again inside Apps Script.
- Restrict spreadsheet sharing to the owner and explicitly authorized administrators.

## Cloudflare provider

- Use parameterized D1 statements.
- Keep D1 bindings and Resend credentials server-side.
- Separate submission persistence from email notification status.
- Do not expose D1 data through public read endpoints.

## Data protection

- Collect only fields required for the contact workflow.
- Define retention and deletion procedures before production.
- Restrict access to stored submissions.
- Escape untrusted content when rendering HTML emails.
- Sanitize email subject values to prevent header injection.
- Do not include personal submission content in analytics or routine logs.

## Release gates

A production release requires passing automated tests, provider integration tests, admin authorization tests, abuse-control tests, secret scanning, deployment smoke tests, and a documented review of unresolved risks.
