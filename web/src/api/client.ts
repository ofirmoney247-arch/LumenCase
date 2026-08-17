import type {
  CaseDetail,
  CaseFilters,
  CaseListItem,
  CaseStatus,
  CreateActionInput,
  Dashboard,
  ActionStatus,
  UpdateFieldInput
} from "./types";

const apiBaseUrl = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");
const unavailableMessage = import.meta.env.PROD
  ? "The LumenCase demo is temporarily unavailable. Please wait a moment and try again."
  : "Could not reach the LumenCase API. Start the backend and try again.";

export class ApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      headers: { "Content-Type": "application/json", ...init?.headers },
      ...init
    });
  } catch {
    throw new ApiError(unavailableMessage);
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null) as { detail?: string; errors?: Record<string, string[]> } | null;
    const validationMessage = body?.errors ? Object.values(body.errors).flat().join(" ") : undefined;
    if (response.status >= 500 && !validationMessage && !body?.detail) {
      throw new ApiError(unavailableMessage);
    }
    throw new ApiError(validationMessage ?? body?.detail ?? "Something went wrong while saving the change.");
  }

  return response.json() as Promise<T>;
}

export function getDashboard(): Promise<Dashboard> {
  return request<Dashboard>("/api/dashboard");
}

export function getCases(filters: CaseFilters): Promise<CaseListItem[]> {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("query", filters.query.trim());
  if (filters.status !== "All") params.set("status", filters.status);
  if (filters.priority !== "All") params.set("priority", filters.priority);
  const suffix = params.size ? `?${params.toString()}` : "";
  return request<CaseListItem[]>(`/api/cases${suffix}`);
}

export function getCase(caseId: string): Promise<CaseDetail> {
  return request<CaseDetail>(`/api/cases/${caseId}`);
}

export function resetPracticeCase(): Promise<CaseDetail> {
  return request<CaseDetail>("/api/demo/practice-case", { method: "POST" });
}

export function updateExtractedField(
  caseId: string,
  documentId: string,
  fieldId: string,
  input: UpdateFieldInput
): Promise<CaseDetail> {
  return request<CaseDetail>(`/api/cases/${caseId}/documents/${documentId}/fields/${fieldId}`, {
    method: "PATCH",
    body: JSON.stringify(input)
  });
}

export function updateCaseStatus(caseId: string, status: CaseStatus): Promise<CaseDetail> {
  return request<CaseDetail>(`/api/cases/${caseId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status })
  });
}

export function createFollowUpAction(caseId: string, input: CreateActionInput): Promise<CaseDetail> {
  return request<CaseDetail>(`/api/cases/${caseId}/actions`, {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export function updateFollowUpActionStatus(
  caseId: string,
  actionId: string,
  status: ActionStatus
): Promise<CaseDetail> {
  return request<CaseDetail>(`/api/cases/${caseId}/actions/${actionId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status })
  });
}
