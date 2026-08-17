import { FormEvent, useEffect, useState } from "react";
import {
  ApiError,
  createFollowUpAction,
  updateCaseStatus,
  updateExtractedField,
  updateFollowUpActionStatus
} from "../api/client";
import type {
  CaseDetail as CaseDetailData,
  CaseStatus,
  CreateActionInput,
  ExtractedField,
  FieldDecision,
  FollowUpAction
} from "../api/types";
import { confidenceLabel, dateInputValue, formatDate, formatDateTime } from "../utils";
import { DecisionPill, PriorityPill, StatusPill } from "./StatusPill";

interface CaseDetailProps {
  reviewCase: CaseDetailData | null;
  isLoading: boolean;
  error?: string;
  isPracticeMode?: boolean;
  onCaseChanged: (reviewCase: CaseDetailData) => void;
}

const caseStatuses: CaseStatus[] = ["NeedsReview", "InProgress", "FollowUpRequired", "Resolved"];

export function CaseDetail({ reviewCase, isLoading, error, isPracticeMode = false, onCaseChanged }: CaseDetailProps) {
  const [nextStatus, setNextStatus] = useState<CaseStatus>("NeedsReview");
  const [statusSaving, setStatusSaving] = useState(false);
  const [statusError, setStatusError] = useState<string>();

  useEffect(() => {
    if (reviewCase) {
      setNextStatus(reviewCase.status);
      setStatusError(undefined);
    }
  }, [reviewCase]);

  if (isLoading) {
    return <section className="case-detail-empty"><div className="spinner" /> Loading case workspace…</section>;
  }

  if (error) {
    return <section className="case-detail-empty error-state"><strong>Could not load this case</strong><span>{error}</span></section>;
  }

  if (!reviewCase) {
    return <section className="case-detail-empty"><span className="empty-orb">◌</span><strong>Select a case to begin</strong><span>Open a case from the review queue to inspect extracted values and record a decision.</span></section>;
  }

  const saveStatus = async () => {
    if (nextStatus === reviewCase.status) return;
    setStatusSaving(true);
    setStatusError(undefined);
    try {
      onCaseChanged(await updateCaseStatus(reviewCase.id, nextStatus));
    } catch (cause) {
      setStatusError(cause instanceof ApiError ? cause.message : "Could not update the status.");
    } finally {
      setStatusSaving(false);
    }
  };

  return (
    <section className="case-detail" aria-label={`Case ${reviewCase.reference}`}>
      <header className="case-header" data-tour="case-summary">
        <div className="case-header-main">
          <div className="case-reference-row">
            <span className="case-reference">{reviewCase.reference}</span>
            <StatusPill status={reviewCase.status} />
            <PriorityPill priority={reviewCase.priority} />
          </div>
          <h1>{reviewCase.title}</h1>
          <p>{reviewCase.summary}</p>
        </div>
        <div className="status-editor" data-practice="status-editor">
          <label>
            <span>Workflow status</span>
            <select value={nextStatus} onChange={(event) => setNextStatus(event.target.value as CaseStatus)}>
              {caseStatuses.map((status) => <option value={status} key={status}>{status.replace(/([A-Z])/g, " $1").trim()}</option>)}
            </select>
          </label>
          <button className="button secondary" disabled={statusSaving || nextStatus === reviewCase.status} onClick={() => void saveStatus()}>
            {statusSaving ? "Saving…" : "Update status"}
          </button>
          {statusError && <p className="inline-error">{statusError}</p>}
        </div>
      </header>

      <div className="case-context-grid">
        <article className="context-card">
          <span className="context-icon">A</span>
          <div><small>Account</small><strong>{reviewCase.account.name}</strong><span>{reviewCase.account.industry}</span></div>
        </article>
        <article className="context-card">
          <span className="context-icon">C</span>
          <div><small>Contact</small><strong>{reviewCase.contact.fullName}</strong><span>{reviewCase.contact.jobTitle} · {reviewCase.contact.email}</span></div>
        </article>
        <article className="context-card">
          <span className="context-icon">↗</span>
          <div><small>Case owner</small><strong>{reviewCase.ownerName}</strong><span>Due {formatDate(reviewCase.dueAtUtc)}</span></div>
        </article>
      </div>

      <div className="detail-columns">
        <div className="primary-column">
          <section className="detail-card document-card" data-tour="field-review">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Human verification</p>
                <h2>Extracted document values</h2>
              </div>
              <span className="review-instruction">Edit only when the source value needs correction.</span>
            </div>
            {reviewCase.documents.map((document) => (
              <div className="document-block" key={document.id}>
                <div className="document-summary">
                  <div className="document-icon">▧</div>
                  <div><strong>{document.fileName}</strong><span>{document.documentType} · received {formatDate(document.receivedAtUtc)}</span></div>
                  <span className={`document-status ${document.reviewStatus}`}>{document.reviewStatus.replace(/([A-Z])/g, " $1").trim()}</span>
                </div>
                <div className="field-table" role="table" aria-label={`${document.fileName} extracted fields`}>
                  <div className="field-table-head" role="row">
                    <span>Field</span><span>Reviewed value</span><span>Confidence</span><span>Decision</span><span />
                  </div>
                  {document.fields.map((field) => (
                    <ReviewFieldRow
                      key={field.id}
                      field={field}
                      caseId={reviewCase.id}
                      documentId={document.id}
                      onCaseChanged={onCaseChanged}
                    />
                  ))}
                </div>
              </div>
            ))}
          </section>

          <section className="detail-card audit-card" data-tour="audit-history">
            <div className="section-heading"><div><p className="eyebrow">Traceability</p><h2>Audit history</h2></div></div>
            <ol className="audit-timeline">
              {reviewCase.auditEvents.map((event) => (
                <li key={event.id}>
                  <span className="audit-dot" />
                  <div><strong>{event.message}</strong><span>{event.actor} · {formatDateTime(event.occurredAtUtc)}</span></div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="secondary-column">
          <ActionPanel reviewCase={reviewCase} isPracticeMode={isPracticeMode} onCaseChanged={onCaseChanged} />
          <section className="detail-card help-card">
            <p className="eyebrow">How this demo works</p>
            <h2>Review with confidence</h2>
            <p>Confidence indicates the mock extractor’s certainty. Your review decision—not the score—becomes the recorded outcome.</p>
            <ul><li>Verify accurate values.</li><li>Correct uncertain values.</li><li>Add a follow-up when work continues.</li></ul>
          </section>
        </aside>
      </div>
    </section>
  );
}

function ReviewFieldRow({
  field,
  caseId,
  documentId,
  onCaseChanged
}: {
  field: ExtractedField;
  caseId: string;
  documentId: string;
  onCaseChanged: (reviewCase: CaseDetailData) => void;
}) {
  const [value, setValue] = useState(field.displayValue);
  const [decision, setDecision] = useState<Exclude<FieldDecision, "Pending">>(field.decision === "Pending" ? "Verified" : field.decision);
  const [note, setNote] = useState(field.reviewerNote ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    setValue(field.displayValue);
    setDecision(field.decision === "Pending" ? "Verified" : field.decision);
    setNote(field.reviewerNote ?? "");
    setError(undefined);
  }, [field.id, field.displayValue, field.decision, field.reviewerNote]);

  const save = async () => {
    setSaving(true);
    setError(undefined);
    try {
      const updated = await updateExtractedField(caseId, documentId, field.id, { value, decision, reviewerNote: note });
      onCaseChanged(updated);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not save this field.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="field-row" role="row" data-practice-field={field.label}>
      <div className="field-label" role="cell"><strong>{field.label}</strong><span>{field.sourceLabel}{field.isRequired ? " · required" : ""}</span></div>
      <div className="field-value" role="cell">
        <input value={value} onChange={(event) => setValue(event.target.value)} aria-label={`${field.label} reviewed value`} />
        <details><summary>Add note</summary><textarea value={note} onChange={(event) => setNote(event.target.value)} rows={2} aria-label={`${field.label} reviewer note`} /></details>
      </div>
      <div className="confidence-cell" role="cell"><span className={`confidence-bar ${field.confidence < 0.8 ? "low" : ""}`}><i style={{ width: `${field.confidence * 100}%` }} /></span><small>{confidenceLabel(field.confidence)}</small></div>
      <div role="cell" className="decision-cell"><select value={decision} onChange={(event) => setDecision(event.target.value as Exclude<FieldDecision, "Pending">)} aria-label={`${field.label} decision`}><option value="Verified">Verified</option><option value="Corrected">Corrected</option></select><DecisionPill decision={field.decision} /></div>
      <div role="cell" className="field-save"><button className="button text-button" disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : field.decision === "Pending" ? "Review" : "Save"}</button>{error && <span className="inline-error">{error}</span>}</div>
    </div>
  );
}

function ActionPanel({
  reviewCase,
  isPracticeMode,
  onCaseChanged
}: {
  reviewCase: CaseDetailData;
  isPracticeMode: boolean;
  onCaseChanged: (reviewCase: CaseDetailData) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [assignedTo, setAssignedTo] = useState("Maya Cohen");
  const [dueAt, setDueAt] = useState(dateInputValue(reviewCase.dueAtUtc));
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [actionSavingId, setActionSavingId] = useState<string>();
  const [error, setError] = useState<string>();
  const allFieldsReviewed = reviewCase.documents
    .flatMap((document) => document.fields)
    .every((field) => field.decision !== "Pending");

  useEffect(() => {
    setDueAt(dateInputValue(reviewCase.dueAtUtc));
    setError(undefined);
  }, [reviewCase.id, reviewCase.dueAtUtc]);

  useEffect(() => {
    if (!isPracticeMode || !allFieldsReviewed || reviewCase.followUpActions.length > 0) return;

    setIsOpen(true);
    setTitle("Confirm corrected total with finance");
    setAssignedTo("Maya Cohen");
    setDescription("Confirm the corrected ₪ 4,680.00 total before the fictional payment run.");
  }, [allFieldsReviewed, isPracticeMode, reviewCase.followUpActions.length, reviewCase.id]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(undefined);
    const input: CreateActionInput = {
      title,
      assignedTo,
      description,
      dueAtUtc: new Date(`${dueAt}T12:00:00Z`).toISOString()
    };

    try {
      onCaseChanged(await createFollowUpAction(reviewCase.id, input));
      setTitle("");
      setDescription("");
      setIsOpen(false);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not create the follow-up action.");
    } finally {
      setSaving(false);
    }
  };

  const toggleAction = async (action: FollowUpAction) => {
    setActionSavingId(action.id);
    setError(undefined);
    try {
      onCaseChanged(await updateFollowUpActionStatus(
        reviewCase.id,
        action.id,
        action.status === "Open" ? "Complete" : "Open"
      ));
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not update the action.");
    } finally {
      setActionSavingId(undefined);
    }
  };

  return (
    <section className="detail-card actions-card" data-tour="follow-up-actions">
      <div className="section-heading"><div><p className="eyebrow">Next steps</p><h2>Follow-up actions</h2></div><button className="button icon-button" onClick={() => setIsOpen((open) => !open)} aria-label="Add follow-up action">+</button></div>
      {reviewCase.followUpActions.length === 0 && <p className="empty-actions">No open follow-up actions.</p>}
      <ul className="action-list">
        {reviewCase.followUpActions.map((action) => <li key={action.id}>
          <button
            className={`action-check ${action.status}`}
            data-practice="action-checkbox"
            disabled={actionSavingId === action.id}
            onClick={() => void toggleAction(action)}
            aria-label={`${action.status === "Open" ? "Complete" : "Reopen"} ${action.title}`}
          />
          <div><strong>{action.title}</strong><span>{action.assignedTo} · due {formatDate(action.dueAtUtc)}</span>{action.description && <small>{action.description}</small>}</div>
        </li>)}
      </ul>
      {isOpen && (
        <form className="action-form" data-practice="action-form" onSubmit={(event) => void submit(event)}>
          <label>Action title<input required maxLength={180} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Request purchase order" /></label>
          <label>Assign to<input required maxLength={120} value={assignedTo} onChange={(event) => setAssignedTo(event.target.value)} /></label>
          <label>Due date<input required type="date" value={dueAt} onChange={(event) => setDueAt(event.target.value)} /></label>
          <label>Context <textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={2} /></label>
          {error && <p className="inline-error">{error}</p>}
          <button className="button primary" disabled={saving}>{saving ? "Adding…" : "Add action"}</button>
        </form>
      )}
    </section>
  );
}
