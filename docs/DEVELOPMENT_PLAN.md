# FormBridge Development Plan

## Release classification

- **Prototype:** Demonstrates a narrow capability; not production-ready.
- **Release Candidate:** Feature complete with verification and unresolved issues documented.
- **Production Release:** Acceptance criteria, security review, operational readiness, and deployment verification complete.

## Milestone count

FormBridge V1.0 contains **7 planned milestones (M0–M6)**. M0 is the architecture baseline; M1–M6 deliver and verify V1.0. **M7 (Mode 2 automatic fallback) is a post-V1.0 enhancement**, not part of the V1.0 milestone count. See [Project Roadmap](PROJECT_ROADMAP.md) for the milestone overview, detailed goals, completion gates, and future work.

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
- [ ] Commit the dependency lockfile generated from the verified local install.
- [ ] Record successful local type-check and test results for the current branch.
- [ ] Add CI workflow and validate it on GitHub.

### M2 — Core API
- [x] Runtime request validation (initial rules implemented; further hardening remains).
- [x] Request-size and content-type enforcement.
- [x] Add server-side Turnstile verifier (route integration and tests pending).
- [x] CORS origin allowlist (initial implementation).
- [x] Add KV-backed rate-limit helper (route integration and strict atomic enforcement remain pending).
- [x] Add initial D1 idempotency/audit schema (transactional claim/replay implementation remains pending).
- [ ] Correlation IDs and safe operational logging.

### M3 — Google provider
- [x] Add initial Apps Script receiver source and setup guide (deployment pending).
- [x] Add receiver-side HMAC verification and best-effort replay check (Worker signer/interoperability tests pending).
- [x] Add receiver-side Google Sheets append implementation (integration verification pending).
- [x] Add receiver-side MailApp notification attempt and status recording (integration verification pending).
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


## Roadmap maintenance

- The authoritative milestone overview and completion gates are maintained in [docs/PROJECT_ROADMAP.md](PROJECT_ROADMAP.md).
- Update both this checklist and the roadmap whenever scope or milestone status changes.
- Do not mark a milestone complete based only on committed code; attach verification evidence.
