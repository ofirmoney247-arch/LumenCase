import type { CaseFilters, CaseListItem, CasePriority, CaseStatus } from "../api/types";
import { formatDate } from "../utils";
import { PriorityPill, StatusPill } from "./StatusPill";

interface CaseListProps {
  cases: CaseListItem[];
  filters: CaseFilters;
  selectedCaseId?: string;
  isLoading: boolean;
  onFiltersChange: (filters: CaseFilters) => void;
  onSelectCase: (caseId: string) => void;
}

const statuses: Array<CaseStatus | "All"> = ["All", "NeedsReview", "InProgress", "FollowUpRequired", "Resolved"];
const priorities: Array<CasePriority | "All"> = ["All", "High", "Normal", "Low"];

export function CaseList({
  cases,
  filters,
  selectedCaseId,
  isLoading,
  onFiltersChange,
  onSelectCase
}: CaseListProps) {
  return (
    <aside className="case-list-panel" aria-label="Cases" data-tour="case-queue">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Review queue</p>
          <h2>Cases</h2>
        </div>
        <span className="count-badge">{cases.length}</span>
      </div>

      <div className="filter-stack">
        <label className="search-field">
          <span className="sr-only">Search cases</span>
          <input
            value={filters.query}
            onChange={(event) => onFiltersChange({ ...filters, query: event.target.value })}
            placeholder="Search reference or account"
          />
        </label>
        <div className="select-row">
          <label>
            <span className="sr-only">Filter by status</span>
            <select
              value={filters.status}
              onChange={(event) => onFiltersChange({ ...filters, status: event.target.value as CaseStatus | "All" })}
            >
              {statuses.map((status) => <option key={status} value={status}>{status === "All" ? "All statuses" : status.replace(/([A-Z])/g, " $1").trim()}</option>)}
            </select>
          </label>
          <label>
            <span className="sr-only">Filter by priority</span>
            <select
              value={filters.priority}
              onChange={(event) => onFiltersChange({ ...filters, priority: event.target.value as CasePriority | "All" })}
            >
              {priorities.map((priority) => <option key={priority} value={priority}>{priority === "All" ? "All priority" : priority}</option>)}
            </select>
          </label>
        </div>
      </div>

      <div className="case-list" aria-live="polite">
        {isLoading && <p className="list-message">Loading review queue…</p>}
        {!isLoading && cases.length === 0 && <p className="list-message">No cases match these filters.</p>}
        {!isLoading && cases.map((reviewCase) => (
          <button
            className={`case-list-item ${selectedCaseId === reviewCase.id ? "selected" : ""}`}
            key={reviewCase.id}
            onClick={() => onSelectCase(reviewCase.id)}
          >
            <span className="case-list-topline">
              <b>{reviewCase.reference}</b>
              <PriorityPill priority={reviewCase.priority} />
            </span>
            <strong>{reviewCase.title}</strong>
            <span className="case-list-account">{reviewCase.accountName} · {reviewCase.contactName}</span>
            <span className="case-list-bottomline">
              <StatusPill status={reviewCase.status} />
              <small>Due {formatDate(reviewCase.dueAtUtc)}</small>
            </span>
            <span className="case-list-meta">
              {reviewCase.pendingFieldCount > 0 ? `${reviewCase.pendingFieldCount} fields to review` : "Fields reviewed"}
              {reviewCase.openActionCount > 0 && ` · ${reviewCase.openActionCount} action${reviewCase.openActionCount > 1 ? "s" : ""}`}
            </span>
          </button>
        ))}
      </div>
    </aside>
  );
}
