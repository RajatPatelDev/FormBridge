# FormBridge Threat Model

## Scope

This initial threat model covers the public Worker gateway, administrator control plane, Google Apps Script provider, Cloudflare D1 provider, and notification integrations.

## Assets

- Contact submission contents and sender email addresses.
- Provider credentials and HMAC signing secrets.
- Active provider configuration.
- Administrator identity and permissions.
- Idempotency and request-reconciliation records.
- Audit events and operational metadata.

## Trust boundaries

1. Public visitor to Cloudflare Worker.
2. Worker to Cloudflare D1.
3. Worker to Google Apps Script.
4. Worker to Resend.
5. Administrator browser through Cloudflare Access to protected Worker routes.
6. Apps Script to Google Sheets and MailApp.

## Threats and mitigations

| Threat | Potential impact | Planned mitigation |
|---|---|---|
| Automated spam | Quota exhaustion and inbox abuse | Turnstile, honeypot, rate controls |
| Oversized or malformed payload | Resource exhaustion or parser errors | Body-size cap and strict validation |
| Forged admin identity | Unauthorized provider changes | Verify Access JWT and authorize server-side |
| Forged Worker-to-Google request | Unauthorized writes | HMAC signature, timestamp, replay protection |
| Replayed signed request | Duplicate submissions | Unique request IDs and idempotency records |
| Duplicate browser retry | Duplicate records or emails | Idempotency key and stored request outcome |
| SQL injection | Data disclosure or modification | Parameterized statements |
| Credential leakage | Provider compromise | Secret stores, Git ignore, rotation |
| Email header injection | Mail abuse | Subject normalization and control-character rejection |
| XSS in email content | Unsafe rendered email | Context-appropriate HTML escaping |
| Provider timeout after commit | Duplicate fallback writes | Reconciliation before any future fallback |
| Excessive logging | Exposure of personal data | Structured redacted logs |

## Residual risks

- Free-tier quotas can be exhausted or changed by vendors.
- Email delivery can fail or be delayed.
- Google Apps Script has execution and concurrency limits.
- Rate limiting may be approximate depending on the selected Cloudflare mechanism.
- A gateway/control-plane outage affects both provider modes.
- CORS cannot prevent direct non-browser requests.

Residual risks must be reviewed before production deployment. This document will be updated as implementation details become concrete.
