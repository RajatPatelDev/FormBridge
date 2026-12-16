# Google Apps Script Provider

This folder contains the initial Apps Script receiver for FormBridge's Google provider.

## Current status

The receiver is committed as an implementation draft. It has not been deployed or integration-tested. The Worker-side HMAC signer/provider adapter is not implemented yet.

## Required Script Properties

Configure these in the Apps Script project settings; do not commit real values:

| Property | Purpose |
|---|---|
| `FORM_BRIDGE_HMAC_SECRET` | Shared high-entropy HMAC secret |
| `SPREADSHEET_ID` | Destination Google Spreadsheet ID |
| `OWNER_EMAIL` | Optional notification recipient |
| `SHEET_NAME` | Optional destination tab; defaults to Submissions |

## Deployment outline

1. Create a standalone Apps Script project owned by the account that should own the data.
2. Add `Code.gs`.
3. Set Script Properties using secret values generated outside the repository.
4. Ensure the spreadsheet is accessible only to the owner and authorized administrators.
5. Deploy as a Web App executing as the owner.
6. Do not enable the provider in FormBridge until the Worker adapter, signature interoperability tests, replay handling review, and deployment verification are complete.

## Signed request envelope

The receiver expects JSON shaped like:

```json
{
  "timestamp": 1797420000,
  "nonce": "a-unique-random-identifier-at-least-32-characters",
  "signature": "64-character-lowercase-hex-hmac-sha256",
  "payload": {
    "name": "Example Visitor",
    "email": "visitor@example.com",
    "subject": "Project enquiry",
    "message": "I would like to discuss a project."
  }
}
```

The signature is HMAC-SHA256 over the UTF-8 string:

`timestamp + "." + nonce + "." + JSON.stringify(payload)`

The Worker implementation must use exactly the same payload serialization and canonical string. Do not hand-build a signature in the browser.

## Important security notes

- The receiver validates the submission independently.
- The receiver persists the row before attempting notification.
- Email notification failure does not delete the stored submission.
- ScriptCache replay protection is best-effort, not a transactional guarantee.
- Apps Script quotas and execution limits apply.
- The public Apps Script deployment URL is not itself an authentication mechanism; the HMAC envelope is required.
