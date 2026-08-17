export type CaseStatus = "NeedsReview" | "InProgress" | "FollowUpRequired" | "Resolved";
export type CasePriority = "Low" | "Normal" | "High";
export type DocumentReviewStatus = "ExtractionReady" | "NeedsReview" | "Verified";
export type FieldDecision = "Pending" | "Verified" | "Corrected";
export type ActionStatus = "Open" | "Complete";

export interface CaseListItem {
  id: string;
  reference: string;
  title: string;
  accountName: string;
  contactName: string;
  status: CaseStatus;
  priority: CasePriority;
  ownerName: string;
  dueAtUtc: string;
  pendingFieldCount: number;
  openActionCount: number;
}

export interface Dashboard {
  needsReviewCount: number;
  inProgressCount: number;
  followUpRequiredCount: number;
  resolvedThisWeekCount: number;
  recentCases: CaseListItem[];
}

export interface Account {
  id: string;
  name: string;
  industry: string;
}

export interface Contact {
  id: string;
  fullName: string;
  email: string;
  jobTitle: string;
}

export interface ExtractedField {
  id: string;
  label: string;
  value: string;
  verifiedValue: string | null;
  displayValue: string;
  confidence: number;
  sourceLabel: string;
  isRequired: boolean;
  decision: FieldDecision;
  reviewerNote: string | null;
  decidedAtUtc: string | null;
}

export interface ReviewDocument {
  id: string;
  fileName: string;
  documentType: string;
  receivedAtUtc: string;
  extractedAtUtc: string | null;
  reviewStatus: DocumentReviewStatus;
  fields: ExtractedField[];
}

export interface FollowUpAction {
  id: string;
  title: string;
  description: string | null;
  assignedTo: string;
  dueAtUtc: string;
  createdAtUtc: string;
  status: ActionStatus;
}

export interface AuditEvent {
  id: string;
  type: string;
  message: string;
  actor: string;
  occurredAtUtc: string;
}

export interface CaseDetail {
  id: string;
  reference: string;
  title: string;
  summary: string;
  status: CaseStatus;
  priority: CasePriority;
  ownerName: string;
  dueAtUtc: string;
  createdAtUtc: string;
  account: Account;
  contact: Contact;
  documents: ReviewDocument[];
  followUpActions: FollowUpAction[];
  auditEvents: AuditEvent[];
}

export interface CaseFilters {
  query: string;
  status: CaseStatus | "All";
  priority: CasePriority | "All";
}

export interface UpdateFieldInput {
  value: string;
  decision: Exclude<FieldDecision, "Pending">;
  reviewerNote?: string;
}

export interface CreateActionInput {
  title: string;
  description?: string;
  assignedTo: string;
  dueAtUtc: string;
}
