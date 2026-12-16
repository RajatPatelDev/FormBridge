import type { SubmissionInput } from "../../../../packages/contracts/src/index";

export const MAX_REQUEST_BYTES = 16 * 1024;

export interface ValidatedSubmission {
  submission: SubmissionInput;
  honeypotTriggered: boolean;
}

export interface ValidationIssue {
  field: string;
  message: string;
}

export type ValidationResult =
  | { success: true; data: ValidatedSubmission }
  | { success: false; issues: ValidationIssue[] };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const ALLOWED_FIELDS = new Set([
  "name",
  "email",
  "subject",
  "message",
  "website"
]);

/**
 * Validates the decoded JSON object and returns normalized submission data.
 *
 * This function is deliberately independent of Request/Response and provider
 * code, so it can be tested without starting a Worker or contacting a service.
 */
export function validateSubmission(value: unknown): ValidationResult {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return {
      success: false,
      issues: [{ field: "body", message: "The request body must be a JSON object." }]
    };
  }

  const input = value as Record<string, unknown>;
  const issues: ValidationIssue[] = [];

  for (const field of Object.keys(input)) {
    if (!ALLOWED_FIELDS.has(field)) {
      issues.push({
        field,
        message: "This field is not supported."
      });
    }
  }

  const name = readString(input, "name", issues);
  const email = readString(input, "email", issues);
  const subject = readString(input, "subject", issues);
  const message = readString(input, "message", issues);
  const website = readString(input, "website", issues, false);

  if (name !== undefined && (name.length < 2 || name.length > 80)) {
    issues.push({ field: "name", message: "Name must contain 2–80 characters." });
  }

  if (email !== undefined) {
    if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
      issues.push({ field: "email", message: "Please enter a valid email address." });
    }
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

  if (issues.length > 0 || name === undefined || email === undefined ||
      subject === undefined || message === undefined) {
    return { success: false, issues };
  }

  return {
    success: true,
    data: {
      submission: { name, email, subject, message },
      honeypotTriggered: Boolean(website)
    }
  };
}

function readString(
  input: Record<string, unknown>,
  field: string,
  issues: ValidationIssue[],
  required = true
): string | undefined {
  const value = input[field];

  if (value === undefined && !required) {
    return "";
  }

  if (typeof value !== "string") {
    issues.push({
      field,
      message: required ? "This field is required and must be text." : "This field must be text."
    });
    return undefined;
  }

  return value.trim();
}
