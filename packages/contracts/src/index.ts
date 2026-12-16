/**
 * Shared, provider-neutral contracts.
 *
 * These TypeScript types define data shapes exchanged by the API gateway,
 * business logic, and future provider adapters. They are compile-time checks;
 * untrusted incoming JSON still requires runtime validation.
 */

/** Mode 2 is reserved for a future primary-provider/fallback strategy. */
export type OperationMode = "single" | "primary_fallback";

/** Stable identifiers for the two planned submission providers. */
export type ProviderId = "google_apps_script" | "cloudflare";

/** Notification delivery is tracked separately from durable submission storage. */
export type NotificationStatus = "pending" | "sent" | "failed";

/** Fields accepted from a validated website submission. */
export interface SubmissionInput {
  name: string;
  email: string;
  subject: string;
  message: string;
}

/** Internal submission record after the API assigns an ID and timestamp. */
export interface Submission extends SubmissionInput {
  id: string;
  submittedAt: string;
}

/** Result returned by an email notification adapter. */
export interface NotificationResult {
  status: NotificationStatus;
  provider: string;
  errorCode?: string;
}

/** Public response data after a provider confirms durable storage. */
export interface SubmissionResult {
  submissionId: string;
  status: "accepted";
  notificationStatus: NotificationStatus;
}

/** Metadata shared by success and error response envelopes. */
export interface ApiMeta {
  apiVersion: string;
  timestamp?: string;
}

/** Generic success envelope keeps endpoint payloads strongly typed. */
export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta: ApiMeta;
}

/** Standardized API error envelope, optionally with field-level details. */
export interface ApiError {
  success: false;
  error: {
    code: string;
    message: string;
    fields?: Record<string, string>;
  };
  meta: ApiMeta;
}

/** Union lets callers narrow response type by checking the success property. */
export type ApiResponse<T> = ApiSuccess<T> | ApiError;
