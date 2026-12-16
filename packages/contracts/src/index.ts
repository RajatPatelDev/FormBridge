/**
 * Shared, provider-neutral contracts.
 *
 * These types describe the boundary between the API core and provider
 * adapters. Runtime validation will be implemented separately before
 * accepting public submissions.
 */

export type OperationMode = "single" | "primary_fallback";

export type ProviderId = "google_apps_script" | "cloudflare";

export type NotificationStatus = "pending" | "sent" | "failed";

export interface SubmissionInput {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export interface Submission extends SubmissionInput {
  id: string;
  submittedAt: string;
}

export interface NotificationResult {
  status: NotificationStatus;
  provider: string;
  errorCode?: string;
}

export interface SubmissionResult {
  submissionId: string;
  status: "accepted";
  notificationStatus: NotificationStatus;
}

export interface ApiMeta {
  apiVersion: string;
  timestamp?: string;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta: ApiMeta;
}

export interface ApiError {
  success: false;
  error: {
    code: string;
    message: string;
    fields?: Record<string, string>;
  };
  meta: ApiMeta;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;
