# FormBridge Project Roadmap

## How many milestones?

FormBridge V1.0 has **7 planned milestones, numbered M0 through M6**.

- **M0** is the architecture and planning baseline.
- **M1–M6** are the implementation, verification, and V1.0 release milestones.
- **M7** is a separately planned post-V1.0 enhancement for Mode 2 automatic provider fallback. It is not part of the V1.0 milestone count.

This distinction keeps the initial release focused: V1.0 supports Mode 1, where an administrator explicitly selects one active provider.

## V1.0 milestone overview

| Milestone | Name | Main outcome | Current status |
|---|---|---|---|
| M0 | Architecture baseline | Agreed architecture, provider boundaries, operating modes, and initial security design | Complete |
| M1 | Project foundation | Repository, TypeScript/Worker tooling, contracts, health route, tests, CI and reproducible setup | Blocked from closure — lockfile and successful local/GitHub CI evidence still required from a real install/run |
| M2 | Core API | Secure request pipeline, validation, CORS, Turnstile, abuse controls, idempotency and normalized responses | In progress — Turnstile verifier, KV rate-limit helper and initial D1 idempotency/audit schema committed; route integration, atomic controls, tests and full idempotency remain |
| M3 | Google provider | Authenticated Apps Script integration, Sheets persistence and MailApp notifications | Started — Apps Script receiver draft and setup/signature documentation committed; Worker signer/adapter, tests and deployment remain |
| M4 | Cloudflare provider | D1 persistence and Resend notification adapter | Not started |
| M5 | Admin control plane | Cloudflare Access-protected administration, provider selection, validation and audit history | Not started |
| M6 | V1.0 release readiness | Portfolio integration, staging E2E tests, security review, monitoring, runbooks and production acceptance | Not started |

## Milestone details and completion gates

### M0 — Architecture baseline
**Goal:** Decide what FormBridge is and establish the boundaries before implementation.

Completion requires:
- Provider-independent Cloudflare Worker gateway design.
- Mode 1 selected for V1.0.
- Google and Cloudflare provider responsibilities defined.
- Mode 2 explicitly deferred.
- Initial API, security and threat-model documentation.

### M1 — Project foundation
**Goal:** Establish a reproducible, testable development environment.

Completion requires:
- Repository and branch conventions.
- TypeScript, Wrangler and test tooling.
- Shared contracts and health endpoint.
- Baseline tests.
- Dependency lockfile committed.
- CI workflow runs type-checks and tests successfully.
- Local setup instructions verified.

### M2 — Core API
**Goal:** Build a provider-independent and secure submission request pipeline.

Completion requires:
- Strict request parsing, content-type and body-size enforcement.
- Runtime validation and normalization.
- Exact CORS origin allowlist.
- Server-side Turnstile verification.
- Rate limiting and abuse controls.
- Durable idempotency design and implementation.
- Consistent errors, safe logging and correlation IDs.
- Unit and integration coverage for security-sensitive paths.

### M3 — Google provider
**Goal:** Support Mode 1 submissions through Google services.

Completion requires:
- Apps Script deployment and configuration.
- Authenticated Worker-to-Apps-Script requests using a signed protocol.
- Timestamp validation and replay protection.
- Google Sheets persistence.
- MailApp notification handling separate from persistence.
- Quota, failure and integration tests.
- No unauthenticated public write path to the Apps Script endpoint.

### M4 — Cloudflare provider
**Goal:** Support Mode 1 submissions through Cloudflare-native storage and email.

Completion requires:
- D1 schema, migrations and indexes.
- Provider adapter using parameterized SQL.
- Resend notification adapter.
- Durable submission before notification attempt.
- Notification failure tracking and recovery behaviour.
- Integration and failure-path tests.

### M5 — Admin control plane
**Goal:** Let an authorized administrator configure FormBridge safely.

Completion requires:
- Cloudflare Access JWT verification (signature, issuer, audience and expiry).
- Authorization checks on every admin endpoint.
- Protected provider configuration and health checks.
- Explicit Mode 1 provider switching with safe validation.
- Audit records for administrative changes.
- No provider secrets exposed to the browser or stored in ordinary configuration rows.

### M6 — V1.0 release readiness
**Goal:** Verify the complete system before calling it production-ready.

Completion requires:
- Portfolio integration against the stable public API contract.
- End-to-end tests using staging provider accounts.
- Security review and remediation of findings.
- Monitoring, error reporting, quota visibility and safe logs.
- Deployment, backup and rollback runbooks.
- Privacy/retention review.
- Production acceptance checklist completed.
- Release tagged only after all required evidence is available.

## Post-V1.0 roadmap

### M7 — Mode 2: Primary provider with controlled fallback
**Goal:** Add optional primary-provider/fallback behaviour after Mode 1 is stable in production.

This is deliberately outside V1.0. It requires:
- Explicit administrator configuration of primary and secondary providers.
- Cross-provider idempotency and reconciliation.
- Safe handling of ambiguous timeouts where the primary may have stored the record even though the gateway did not receive a response.
- Duplicate prevention and observability.
- Failure-injection and recovery tests.
- Clear admin visibility into fallback events.

A retry must never blindly write to the secondary provider when the primary may already have committed the submission.

## How progress is reported

A milestone is not complete merely because code has been committed. Its completion gate must be satisfied with recorded test, review, and operational evidence.

Use these release classifications:
- **Prototype:** Demonstrates a limited capability.
- **Release Candidate:** Feature-complete and verified, with remaining issues documented.
- **Production Release:** Acceptance criteria, security review, operational readiness and deployment verification are complete.

## Learning and documentation requirement

Every milestone must maintain:
- Meaningful inline source comments explaining intent and non-obvious decisions.
- An updated [Code Guide](CODE_GUIDE.md) explaining files, functions, data flow, algorithms, tests and limitations.
- Updated architecture, API, security or operational documentation where behaviour changes.
- Tests that demonstrate the changed behaviour.
