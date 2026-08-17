import type { CasePriority, CaseStatus, FieldDecision } from "./api/types";

export function displayStatus(status: CaseStatus): string {
  return {
    NeedsReview: "Needs review",
    InProgress: "In progress",
    FollowUpRequired: "Follow-up required",
    Resolved: "Resolved"
  }[status];
}

export function displayPriority(priority: CasePriority): string {
  return priority === "Normal" ? "Normal" : priority;
}

export function displayDecision(decision: FieldDecision): string {
  return decision === "Pending" ? "Pending" : decision;
}

export function formatDate(value: string, options?: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...options
  }).format(new Date(value));
}

export function formatDateTime(value: string): string {
  return formatDate(value, { hour: "2-digit", minute: "2-digit" });
}

export function dateInputValue(value: string): string {
  return new Date(value).toISOString().slice(0, 10);
}

export function confidenceLabel(confidence: number): string {
  return `${Math.round(confidence * 100)}% confidence`;
}
