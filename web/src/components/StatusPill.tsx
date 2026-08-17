import type { CasePriority, CaseStatus, FieldDecision } from "../api/types";
import { displayDecision, displayPriority, displayStatus } from "../utils";

interface StatusPillProps {
  status: CaseStatus;
}

export function StatusPill({ status }: StatusPillProps) {
  return <span className={`pill status-pill ${status}`}>{displayStatus(status)}</span>;
}

export function PriorityPill({ priority }: { priority: CasePriority }) {
  return <span className={`pill priority-pill ${priority}`}>{displayPriority(priority)}</span>;
}

export function DecisionPill({ decision }: { decision: FieldDecision }) {
  return <span className={`pill decision-pill ${decision}`}>{displayDecision(decision)}</span>;
}
