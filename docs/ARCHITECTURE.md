# FormBridge Architecture

## Status

Architecture baseline for V1.0. This is a design document, not evidence of a deployed or production-verified service.

## Goals

- Provide one stable HTTPS API for website integrations.
- Allow an administrator to select one active submission provider in Mode 1.
- Keep validation, API responses, and business rules independent of provider implementations.
- Preserve a path to Mode 2 (primary provider with controlled fallback).
- Keep private submissions inaccessible through public API routes.

## System components

### 1. Cloudflare Worker API gateway

The Worker is the stable public entry point. It will own request parsing, request-size enforcement, runtime validation, Turnstile verification, abuse controls, idempotency coordination, provider routing, response normalization, and correlation IDs.

The initial project foundation implements only a liveness endpoint. Submission processing is not implemented yet.

### 2. Control plane

Cloudflare D1 will store non-secret operational configuration, provider selection, idempotency coordination metadata, and administrator audit events. Provider credentials will not be stored in ordinary D1 configuration rows.

The control plane remains on Cloudflare even when Google is the selected submission provider. This is an intentional trade-off: it makes provider switching possible behind one stable gateway, but means the gateway and its control-plane database are shared dependencies.

### 3. Provider A — Google

- Google Apps Script receives authenticated server-to-server requests from the Worker.
- Apps Script validates the signed request and submission fields.
- Google Sheets stores submissions.
- Google MailApp sends notification emails.
- Google Script Properties hold provider-side secrets and configuration.

The Apps Script web app must not accept unauthenticated writes from arbitrary callers. The signing protocol, timestamp validation, replay protection, and deployment configuration must be implemented and tested before enabling this provider.

### 4. Provider B — Cloudflare

- Cloudflare D1 stores submissions.
- Resend sends notification emails.
- The Worker uses parameterized SQL statements.
- Notification failure must not roll back or erase an accepted submission.

### 5. Admin control plane

The admin interface will be protected by Cloudflare Access. The Worker must validate the Access JWT (signature, issuer, audience, and expiry) and enforce authorization on every administrative route. Trusting a client-supplied email header alone is insufficient.

## Provider contracts

The API core will depend on provider-neutral contracts. Provider adapters will implement storage and notification capabilities. Provider-specific code must not leak into the public API response schema.

## Operating modes

### Mode 1 — single provider (V1.0)

Exactly one provider is active. New submissions are routed to that provider. Switching providers requires a health/configuration check and an explicit administrator action. Historical records remain in their original provider unless a separate migration is performed.

### Mode 2 — primary with fallback (future)

Fallback is not enabled in V1.0. It will require idempotency across providers and reconciliation for ambiguous timeouts. The system must not blindly retry a write against a secondary provider when the primary may already have committed it.

## Submission lifecycle

1. Receive and enforce request size/method/content-type constraints.
2. Validate origin policy and verify Turnstile.
3. Validate and normalize all fields server-side.
4. Apply abuse controls and idempotency handling.
5. Read the active provider configuration.
6. Persist the submission through the selected provider.
7. Attempt notification delivery independently.
8. Record notification outcome and return a normalized response.

The API returns an accepted result only after durable submission storage is confirmed. Email delivery is a separate status.

## Availability and cost trade-offs

The gateway and control-plane D1 database are shared dependencies for both modes. Provider A adds a dependency on Google's Apps Script and Sheets services; Provider B adds a dependency on D1 and Resend. Free-tier quotas and service limits can change and must be checked before deployment.

## Non-goals for V1.0

- Public submission retrieval.
- Attachments and file uploads.
- Multi-tenant billing or SaaS account management.
- Automatic provider fallback.
- Automatic historical data migration.
- Guaranteed email delivery without a durable retry mechanism.
