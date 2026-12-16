import type { SubmissionInput } from "../../../../packages/contracts/src/index";

/** Maximum raw request body size: 16 KiB (16 * 1024 bytes). */
export const MAX_REQUEST_BYTES = 16 * 1024;

/** Normalized submission fields plus the supplementary honeypot signal. */
export interface ValidatedSubmission {
  submission: SubmissionInput;
  honeypotTriggered: boolean;
}

/** One user-correctable validation problem. */
export interface ValidationIssue {
  field: string;
  message: string;
}

/**
 * Discriminated union: callers check success to safely narrow the result
 * to either normalized data or a list of validation issues.
 */
export type ValidationResult =
  | { success: true; data: ValidatedSubmission }
  | { success: false; issues: ValidationIssue[] };

/** Pragmatic syntax check, not proof that a mailbox exists or can receive mail. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Reject undocumented keys rather than silently accepting unexpected input. */
const ALLOWED_FIELDS = new Set(["name", "email", "subject", "message", "website"]);

/**
 * Validates a decoded JSON value and returns normalized submission data.
 * It does not depend on Worker Request/Response objects or external providers,
 * so it can be tested as a pure function.
 */
export function validateSubmission(value: unknown): ValidationResult {
  // JSON may be an object, array, primitive, or null. Only an object is valid.
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return {
      success: false,
      issues: [{ field: "body", message: "The request body must be a JSON object." }]
    };
  }

  // The runtime guard above proves this is a non-null, non-array object.
  // Individual properties remain unknown until readString checks their types.
  const input = value as Record<string, unknown>;
  const issues: ValidationIssue[] = [];

  // Explicit allowlist keeps the public request contract predictable.
  for (const field of Object.keys(input)) {
    if (!ALLOWED_FIELDS.has(field)) {
      issues.push({ field, message: "This field is not supported." });
    }
  }

  // readString trims each value and records missing/type errors.
  const name = readString(input, "name", issues);
  const email = readString(input, "email", issues);
  const subject = readString(input, "subject", issues);
  const message = readString(input, "message", issues);
  const website = readString(input, "website", issues, false);

  if (name !== undefined && (name.length < 2 || name.length > 80)) {
    issues.push({ field: "name", message: "Name must contain 2–80 characters." });
  }
  if (email !== undefined && (email.length > 254 || !EMAIL_PATTERN.test(email))) {
    issues.push({ field: "email", message: "Please enter a valid email address." });
  }
  if (subject !== undefined && (subject.length < 3 || subject.length > 120)) {
    issues.push({ field: "subject", message: "Subject must contain 3–120 characters." });
  }
  if (message !== undefined && (message.length < 10 || message.length > 5000)) {
    issues.push({ field: "message", message: "Message must contain 10–5,000 characters." });
  }
  if (website !== undefined && website.length > 200) {
    issues.push({ field: "website", message: "Invalid request." });
  }

  // Return all detected problems in one response. Missing required values
  // also prevent success even if a future change accidentally omits an issue.
  if (issues.length > 0 || name === undefined || email === undefined ||
      subject === undefined || message === undefined) {
    return { success: false, issues };
  }

  return {
    success: true,
    data: {
      submission: { name, email, subject, message },
      // Honeypot is only one spam signal; later middleware adds Turnstile and
      // rate limiting. The handler must decide how to handle a triggered bot signal.
      honeypotTriggered: Boolean(website)
    }
  };
}

/**
 * Reads one input field as text, trims whitespace, and records errors.
 * An absent optional field becomes an empty string; a supplied optional field
 * must still be a string.
 */
function readString(
  input: Record<string, unknown>,
  field: string,
  issues: ValidationIssue[],
  required = true
): string | undefined {
  const value = input[field];

  if (value === undefined && !required) return "";

  if (typeof value !== "string") {
    issues.push({
      field,
      message: required ? "This field is required and must be text." : "This field must be text."
    });
    return undefined;
  }

  return value.trim();
}
