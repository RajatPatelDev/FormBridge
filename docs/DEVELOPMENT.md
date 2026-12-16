# Local Development

## Prerequisites

- Git
- Node.js 22 or newer
- npm (included with Node.js)

Verify the versions:

```powershell
node --version
npm --version
git --version
```

## Clone the project foundation

The initial implementation is on the `feat/project-foundation` branch. The `main` branch remains the stable baseline.

```powershell
git clone --branch feat/project-foundation https://github.com/RajatPatelDev/FormBridge.git
cd FormBridge
```

## Install dependencies

```powershell
npm install
```

This creates `package-lock.json`. Commit that lockfile with the dependency versions resolved on your machine so future installs and CI can use reproducible dependency resolution.

## Run quality checks

```powershell
npm run typecheck
npm test
```

Or run both in sequence:

```powershell
npm run check
```

Do not mark the milestone complete until these commands have actually passed.

## Start the local Worker

```powershell
npm run dev
```

Wrangler normally serves the Worker at `http://localhost:8787`.

In another terminal, test the liveness endpoint:

```powershell
Invoke-RestMethod http://localhost:8787/v1/health
```

Expected response shape:

```json
{
  "success": true,
  "data": {
    "service": "formbridge-api",
    "status": "ok"
  },
  "meta": {
    "apiVersion": "1.0",
    "timestamp": "..."
  }
}
```

The health route is a liveness check only. It does not yet verify D1, Google Apps Script, Resend, or other external dependencies.

## Current limitations

- The submission route performs request parsing and validation but does not persist submissions yet.
- Google and Cloudflare provider adapters are not implemented.
- D1 has not been provisioned or bound.
- No production secrets or provider credentials should be added yet.
- Deployment is intentionally deferred until the integration and security milestones are complete.


## Continuous integration

A GitHub Actions workflow is defined at `.github/workflows/ci.yml`. It runs `npm run check` on pushes and pull requests targeting `main` and `feat/project-foundation`.

The workflow currently uses `npm install` because the repository lockfile is still pending. After committing the verified `package-lock.json`, update CI to use `npm ci`.
