# FormBridge Development Plan

## Release classification

- **Prototype:** Demonstrates a narrow capability; not production-ready.
- **Release Candidate:** Feature complete with verification and unresolved issues documented.
- **Production Release:** Acceptance criteria, security review, operational readiness, and deployment verification complete.

## Milestones

### M0 — Architecture baseline
- [x] Confirm provider-independent gateway architecture.
- [x] Select Mode 1 for initial operation.
- [x] Defer Mode 2 automatic fallback.
- [x] Define initial provider choices and trust boundaries.
- [x] Draft API and security documentation.

### M1 — Project foundation
- [x] Establish repository and development branch.
- [x] Add TypeScript and Worker tooling configuration.
- [x] Add shared provider-neutral API contracts.
- [x] Add initial health endpoint.
- [x] Add baseline unit tests.
- [ ] Install dependencies and generate lockfile.
- [ ] Run type-check and tests in a local environment.
- [ ] Add CI workflow and validate it on GitHub.

### M2 — Core API
- [x] Runtime request validation (initial rules implemented; further hardening remains).
- [x] Request-size and content-type enforcement.
- [ ] Turnstile verification.
- [x] CORS origin allowlist (initial implementation).
- [ ] Rate and abuse controls.
- [ ] Idempotency and normalized error responses.

### M3 — Google provider
- [ ] Apps Script project and deployment.
- [ ] HMAC authentication and replay protection.
- [ ] Google Sheets persistence.
- [ ] MailApp notification handling.
- [ ] Integration and quota tests.

### M4 — Cloudflare provider
- [ ] D1 schema and migrations.
- [ ] D1 submission adapter.
- [ ] Resend notification adapter.
- [ ] Notification failure handling.
- [ ] Integration tests.

### M5 — Admin control plane
- [ ] Cloudflare Access JWT verification.
- [ ] Protected configuration endpoints.
- [ ] Provider health/configuration validation.
- [ ] Safe Mode 1 provider switching.
- [ ] Audit log.

### M6 — Release readiness
- [ ] Portfolio integration.
- [ ] End-to-end tests against staging providers.
- [ ] Security review and remediation.
- [ ] Usage and quota monitoring.
- [ ] Deployment and rollback runbooks.
- [ ] Production acceptance review.

## Development rules

- Use small, reviewable commits with conventional commit messages.
- Never commit secrets or real visitor data.
- Do not enable paid services without explicit approval.
- Do not claim tests pass unless they have actually been run.
- Keep the main branch stable; develop in feature branches and merge through reviewed pull requests.


## Learning documentation standard

- [x] Add meaningful inline comments and function documentation to source modules.
- [x] Maintain docs/CODE_GUIDE.md as the code-by-code learning reference.
- [ ] Update the code guide whenever implementation changes.
