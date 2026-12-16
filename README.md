# FormBridge

**One API. Multiple providers. Complete control.**

FormBridge is a provider-independent form submission API designed to connect websites to interchangeable submission-storage and notification backends through one stable API contract.

## Project status

**Current phase:** Project foundation and core API request pipeline  
**Package version:** 0.1.0 (pre-release)  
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

## Local development

See [Local Development](docs/DEVELOPMENT.md) for prerequisites, installation, quality checks, and running the Worker locally.

## Documentation

- [Project Roadmap — milestones, status and release gates](docs/PROJECT_ROADMAP.md)
- [Code Guide — source explanations and learning notes](docs/CODE_GUIDE.md)
- [Architecture](docs/ARCHITECTURE.md)
- [API specification](docs/API_SPECIFICATION.md)
- [Security model](docs/SECURITY.md)
- [Threat model](docs/THREAT_MODEL.md)
- [Development plan](docs/DEVELOPMENT_PLAN.md)

## License

MIT. See [LICENSE](LICENSE).
