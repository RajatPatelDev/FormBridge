# FormBridge

**One API. Multiple providers. Complete control.**

FormBridge is a provider-independent form submission API designed to connect websites to interchangeable submission-storage and notification backends through one stable API contract.

## Project status

**Current phase:** Architecture and project foundation  
**Target release:** V1.0.0  
**Release status:** Not production-ready; integrations and security controls are not yet implemented or verified.

## Planned architecture

- **API gateway:** Cloudflare Workers (TypeScript)
- **Provider A:** Google Apps Script + Google Sheets + Google MailApp
- **Provider B:** Cloudflare D1 + Resend
- **Initial operating mode:** Mode 1 — one administrator-selected provider
- **Future operating mode:** Mode 2 — primary provider with controlled fallback
- **Bot protection:** Cloudflare Turnstile and a honeypot field
- **Admin access:** Cloudflare Access with server-side identity verification

The public website will use one stable API endpoint regardless of which submission provider is selected.

## Core design principles

1. Provider-independent business logic and API contracts.
2. Server-side validation and security enforcement.
3. Explicit provider configuration and auditable changes.
4. Idempotent submission handling and safe failure semantics.
5. No public endpoint for reading private submissions.
6. Secrets stay in platform secret stores, never in source control or browser code.
7. Tests and deployment evidence are required before a production release.

## Repository structure

The repository will evolve incrementally. The initial foundation will contain the API application, shared contracts, provider adapters, database migrations, tests, and operational documentation.

## Development

Requirements and setup instructions will be added with the project foundation. Do not deploy this repository as a production contact service yet.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [API specification](docs/API_SPECIFICATION.md)
- [Security model](docs/SECURITY.md)
- [Threat model](docs/THREAT_MODEL.md)
- [Development plan](docs/DEVELOPMENT_PLAN.md)

## License

MIT. See [LICENSE](LICENSE).
