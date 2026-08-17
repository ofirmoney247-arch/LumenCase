# LumenCase product specification

## Product

**LumenCase** is a fictional, local-first document review and case-management CRM. It helps an operations team turn an uploaded business document into a reviewable case: extracted values are presented with confidence indicators, a person verifies or corrects them, and the system records follow-up work and an audit trail.

It is an original portfolio project. Its data, workflows, brand, and visuals are synthetic and it has no affiliation with Ofir's employer, Microsoft, Dynamics, or any other organization.

## Problem and audience

Operations teams often receive documents whose important values must be captured accurately before work can continue. A reviewer needs one place to understand the account and contact, inspect extracted values, correct uncertain fields, assign next actions, and know what changed.

The primary persona is **Maya**, an operations reviewer handling a queue of incoming documents. The secondary persona is **Noam**, a team lead tracking workload and blocked items.

## First release (portfolio MVP)

The MVP deliberately covers one complete, interviewable workflow:

1. View a dashboard with review-queue health and recent cases.
2. Filter and open a document-backed case.
3. Inspect case context, document extraction values, confidence levels, and audit history.
4. Verify or correct an extracted field and move the case through its review state.
5. Add, complete, or reopen a follow-up action.

The backend exposes a REST API, uses SQLite locally through EF Core, seeds only synthetic data, validates write requests, returns problem details for errors, and hides extraction behind an interface. The default extraction implementation is deterministic mock data so the app is free to run locally.

## Out of scope for the MVP

- Authentication, authorization, real customer documents, email delivery, file storage, and multi-tenancy.
- A paid OCR provider or a claim of production OCR accuracy.
- A complete CRM platform, Dynamics customization, or any employer-specific business process.
- Docker and cloud deployment until the core flow is stable.

## Domain model

| Concept | Purpose |
| --- | --- |
| Account | Fictional customer organization associated with a case. |
| Contact | Person at the account who is relevant to the case. |
| Case | The work item, its owner, priority, status, and due date. |
| Review document | A synthetic document linked to the case and its extraction state. |
| Extracted field | A key/value candidate, confidence score, source label, and reviewer decision. |
| Follow-up action | A discrete task that keeps the case moving. |
| Audit event | Append-only record of significant review and workflow changes. |

## Workflow states

`New → Extraction ready → Needs review → Verified → Follow-up required → Resolved`

For the MVP, the UI surfaces the operational states **Needs review**, **In progress**, **Follow-up required**, and **Resolved**. A reviewer can mark a field verified or corrected; once all fields are decided, the case may be marked verified. Adding an open action moves a verified case to follow-up required.

## Quality bar

- Responsive, accessible, calm visual design with clear information hierarchy.
- Explicit loading, empty, and error states in the client.
- Predictable API contracts and server-side validation.
- Unit tests for workflow rules and integration tests for high-value endpoints.
- Small, readable components and explanations that Ofir can discuss in an interview.

## Milestones

| Milestone | Outcome | Completion signal | Status |
| --- | --- | --- | --- |
| 1. Vertical slice | Dashboard, case list/detail, mock extraction review, action creation | A seeded case can be reviewed end to end locally. | Complete |
| 2. Portfolio release | Filters, tests, documentation, error UX, screenshots, and launch copy | A recruiter can clone, run, and understand the project. | Complete |
| 3. Production-shaped options | Docker, PostgreSQL switch, optional real OCR adapter, deployment | Optional integrations stay isolated and secrets remain external. | Optional after v1 |

## Design decisions

- **React + TypeScript:** demonstrates modern client-side component design without overstating current professional experience.
- **ASP.NET Core + EF Core:** builds naturally on Ofir's C# and CRM integration background while using modern HTTP APIs.
- **SQLite first:** zero-cost local onboarding; the DbContext remains provider-neutral for a later PostgreSQL migration.
- **Mock extraction adapter:** lets the review workflow be genuinely runnable before an OCR service is chosen.
- **Synthetic seed data:** protects confidentiality and makes demo behavior repeatable.
