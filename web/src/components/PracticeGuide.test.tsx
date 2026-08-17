import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { CaseDetail, FieldDecision, FollowUpAction } from "../api/types";
import { PracticeGuide } from "./PracticeGuide";

const fields = [
  practiceField("invoice-number", "Invoice number", "BES-1042", "Pending", 0.99),
  practiceField("invoice-date", "Invoice date", "2026-08-15", "Pending", 0.96),
  practiceField("total", "Total amount", "₪ 4,860.00", "Pending", 0.64),
  practiceField("terms", "Payment terms", "Net 30", "Verified", 0.91)
];

function practiceField(id: string, label: string, value: string, decision: FieldDecision, confidence: number) {
  return {
    id,
    label,
    value,
    verifiedValue: decision === "Pending" ? null : value,
    displayValue: value,
    confidence,
    sourceLabel: label,
    isRequired: label !== "Payment terms",
    decision,
    reviewerNote: null,
    decidedAtUtc: decision === "Pending" ? null : "2026-08-17T09:02:00Z"
  };
}

function practiceAction(status: FollowUpAction["status"]): FollowUpAction {
  return {
    id: "action-1",
    title: "Confirm corrected total with finance",
    description: "Synthetic follow-up",
    assignedTo: "Maya Cohen",
    dueAtUtc: "2026-08-19T12:00:00Z",
    createdAtUtc: "2026-08-17T10:00:00Z",
    status
  };
}

function practiceCase({
  fieldDecisions = {},
  totalValue = "₪ 4,860.00",
  actions = [],
  status = "NeedsReview"
}: {
  fieldDecisions?: Record<string, FieldDecision>;
  totalValue?: string;
  actions?: FollowUpAction[];
  status?: CaseDetail["status"];
} = {}): CaseDetail {
  return {
    id: "practice-case",
    reference: "LC-GUIDE",
    title: "Review a fictional equipment invoice",
    summary: "Synthetic practice",
    status,
    priority: "High",
    ownerName: "Maya Cohen",
    dueAtUtc: "2026-08-19T00:00:00Z",
    createdAtUtc: "2026-08-17T09:00:00Z",
    account: { id: "account-1", name: "Bluebird Event Studio", industry: "Events" },
    contact: { id: "contact-1", fullName: "Talia Stern", email: "talia@example.test", jobTitle: "Finance manager" },
    documents: [{
      id: "document-1",
      fileName: "bluebird-equipment-invoice.pdf",
      documentType: "Equipment invoice",
      receivedAtUtc: "2026-08-17T08:55:00Z",
      extractedAtUtc: "2026-08-17T09:00:00Z",
      reviewStatus: status === "NeedsReview" ? "NeedsReview" : "Verified",
      fields: fields.map((field) => {
        const decision = fieldDecisions[field.label] ?? field.decision;
        const displayValue = field.label === "Total amount" ? totalValue : field.displayValue;
        return { ...field, decision, displayValue, verifiedValue: decision === "Pending" ? null : displayValue };
      })
    }],
    followUpActions: actions,
    auditEvents: []
  };
}

describe("PracticeGuide", () => {
  it("advances from the fictional scenario through each confirmed workflow state", () => {
    const onExit = vi.fn();
    const props = {
      practiceCaseId: "practice-case",
      onReturnToCase: vi.fn(),
      onRestart: vi.fn().mockResolvedValue(undefined),
      onExit
    };
    const view = render(<PracticeGuide {...props} reviewCase={practiceCase()} />);

    expect(screen.getByRole("dialog")).toHaveTextContent("Let’s review one fictional case together");
    fireEvent.click(screen.getByRole("button", { name: /begin together/i }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Confirm the invoice number");

    view.rerender(<PracticeGuide {...props} reviewCase={practiceCase({ fieldDecisions: { "Invoice number": "Verified" } })} />);
    expect(screen.getByRole("dialog")).toHaveTextContent("Confirm the invoice date");

    view.rerender(<PracticeGuide {...props} reviewCase={practiceCase({ fieldDecisions: { "Invoice number": "Verified", "Invoice date": "Verified" } })} />);
    expect(screen.getByRole("dialog")).toHaveTextContent("Fix the low-confidence total");

    const reviewedFields = { "Invoice number": "Verified", "Invoice date": "Verified", "Total amount": "Corrected" } satisfies Record<string, FieldDecision>;
    view.rerender(<PracticeGuide {...props} reviewCase={practiceCase({ fieldDecisions: reviewedFields, totalValue: "₪ 4,680.00", status: "InProgress" })} />);
    expect(screen.getByRole("dialog")).toHaveTextContent("Create the prepared next step");

    view.rerender(<PracticeGuide {...props} reviewCase={practiceCase({ fieldDecisions: reviewedFields, totalValue: "₪ 4,680.00", actions: [practiceAction("Open")], status: "FollowUpRequired" })} />);
    expect(screen.getByRole("dialog")).toHaveTextContent("Close the follow-up");

    view.rerender(<PracticeGuide {...props} reviewCase={practiceCase({ fieldDecisions: reviewedFields, totalValue: "₪ 4,680.00", actions: [practiceAction("Complete")], status: "InProgress" })} />);
    expect(screen.getByRole("dialog")).toHaveTextContent("Resolve the finished case");

    view.rerender(<PracticeGuide {...props} reviewCase={practiceCase({ fieldDecisions: reviewedFields, totalValue: "₪ 4,680.00", actions: [practiceAction("Complete")], status: "Resolved" })} />);
    expect(screen.getByRole("dialog")).toHaveTextContent("You finished a real workflow");

    fireEvent.click(screen.getByRole("button", { name: "Finish" }));
    expect(onExit).toHaveBeenCalledOnce();
  });
});
