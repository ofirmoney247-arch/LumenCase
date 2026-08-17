# LumenCase

> A fictional, local-first document-review and case-management CRM built as an original portfolio project.

LumenCase turns a synthetic incoming document into a reviewable case. A user opens the case, checks extracted values with confidence indicators, verifies or corrects them, creates a follow-up action when needed, and sees an audit trail of the workflow.

**Status:** portfolio MVP complete · v1.0.0 · public demo deployment ready

[![CI](https://github.com/ofirmoney247-arch/LumenCase/actions/workflows/ci.yml/badge.svg)](https://github.com/ofirmoney247-arch/LumenCase/actions/workflows/ci.yml)

![LumenCase review workspace](docs/images/lumencase-review-workspace.png)

## Why this project exists

This project gives Ofir Katz a concrete way to demonstrate C#/.NET, API, integration, SQL/EF Core, and CRM-adjacent workflow skills while learning React and TypeScript through a small, original product.

It contains **only synthetic data**. It does not use, reproduce, or imply access to employer code, customer data, proprietary rules, Microsoft Dynamics, or any other organization’s systems.

## Features in the first vertical slice

- A dashboard for review-queue health and recent cases.
- A first-visit guided product tour with spotlighted sections, directional callouts, keyboard navigation, dismissal memory, and a permanent replay button.
- A hands-on continuation that creates a resettable `LC-GUIDE` case and coaches the visitor through six real API-backed decisions from verification to resolution.
- Search and status/priority filters.
- Case context: account, contact, owner, due date, document, and audit history.
- Field-level extraction review with editable values, confidence indicators, decisions, and notes.
- Workflow rules: when every field is reviewed, a case advances; a case cannot resolve with pending required fields or open actions.
- Follow-up action creation that moves work into the appropriate workflow state.
- Deterministic mock extraction behind an interface—no paid OCR account or real documents required.
- SQLite seed data, REST endpoints, problem-details validation errors, workflow and API integration tests, and focused React component tests.

## Screenshots

The screenshots below are captured from the local application using its synthetic demo data.

| Review workspace | Field-review focus |
| --- | --- |
| ![Review workspace showing the dashboard and selected case](docs/images/lumencase-review-workspace.png) | ![Field-review workspace showing verification, confidence, and audit history](docs/images/lumencase-field-review.png) |

## Architecture

```text
web/                         React + TypeScript + Vite client
  src/api/                   Typed HTTP client and API contracts
  src/components/            Small, focused UI components
  src/hooks/                 Reusable client behavior such as tour persistence
src/LumenCase.Api/           ASP.NET Core minimal API
  Contracts/                 Request/response records
  Data/                      EF Core DbContext and deterministic seed data
  Domain/                    Workflow entities and enums
  Endpoints/                 HTTP boundary and input validation
  Services/                  Workflow rules, mappings, extraction interface
tests/LumenCase.Api.Tests/   Workflow tests and in-memory API integration tests
docs/                        Product scope, interview notes, and launch copy
```

The client keeps its state intentionally small: `App.tsx` owns filters and the selected case, while components receive typed props and report completed API mutations back to the parent. See [React interview notes](docs/react-interview-notes.md) for an explanation Ofir can use in interviews.

## Stack

| Layer | Choice | Why |
| --- | --- | --- |
| Client | React, TypeScript, Vite | Modern, typed UI with a focused learning surface. |
| API | ASP.NET Core minimal API (.NET 8) | Small, readable REST surface that builds on C# experience. |
| Data | EF Core + SQLite | Free, local, zero-setup data store; provider-neutral DbContext for a later PostgreSQL move. |
| Extraction | `IExtractionService` + `SyntheticExtractionService` | Keeps the product runnable before a real OCR provider is selected. |
| Tests | xUnit, ASP.NET Core test host, Vitest, Testing Library | Covers workflow rules, HTTP contracts, validation, and a client interaction. |

## Run locally

### Prerequisites

- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- Node.js 22.13+ and pnpm (`corepack enable` is a convenient option)

### 1. Start the API

```powershell
cd src/LumenCase.Api
dotnet restore
dotnet run --launch-profile http
```

The API starts on `http://localhost:5078`, creates `lumencase.db`, and seeds four synthetic cases. The database is ignored by Git and can be deleted locally to reset the demo data.

### 2. Start the React client

In another terminal:

```powershell
cd web
pnpm install
pnpm dev
```

Open `http://localhost:5173`. Vite proxies `/api` to the local API. On the first successful load, the guided tour introduces the dashboard, queue, case workflow, field verification, actions, and audit history. Its final step offers a hands-on practice chapter that creates `LC-GUIDE` and waits for the visitor to complete each real workflow action. The explanation can be replayed anytime with **Tour** in the header. For a separately hosted API, copy `.env.example` to `.env` and set `VITE_API_URL`.

## Public demo deployment

The repository includes a multi-stage `Dockerfile` that compiles the React client and serves it from the ASP.NET Core application. The UI and API therefore use one public origin, with no paid frontend service, CORS configuration, or external OCR account required.

[`render.yaml`](render.yaml) defines a free Render web service. To deploy it, create a Render Blueprint from this repository. The service health check uses `/health`, and every push to `main` triggers a fresh container build.

The free demo uses an ephemeral SQLite database by design. All records are synthetic, and the database is recreated with the original seed cases whenever the service restarts. A free Render service can sleep after inactivity, so its first page load may take about a minute. This reset behavior is suitable for a shared portfolio demonstration; it is not a production persistence strategy.

You can also test the production container locally:

```powershell
docker build -t lumencase .
docker run --rm -p 8080:8080 lumencase
```

Then open `http://localhost:8080`.

## Demo data

The database seeds four fictional cases every time a new local database is created:

| Reference | Fictional account | Starting state | Demonstrates |
| --- | --- | --- | --- |
| `LC-24017` | Aster & Finch Logistics | Needs review | Pending fields, confidence scores, correction, and automatic status movement. |
| `LC-24018` | Solara Office Supply | In progress | A previously corrected delivery address and completed document review. |
| `LC-24019` | Cedar & Coast Services | Follow-up required | An open action linked to a verified payment receipt. |
| `LC-24020` | Aster & Finch Logistics | Resolved | A completed case with a compact audit trail. |
| `LC-GUIDE` | Bluebird Event Studio | Created on demand | A safely resettable, six-step guided practice from extraction review to resolution. |

The four numbered cases are seeded with a new database. `LC-GUIDE` is created only when the visitor starts guided practice; restarting practice resets only this case. All names, emails, files, values, and events are synthetic. Demo emails use the reserved `.example.test` domain.

## Verify the project

```powershell
# API unit tests
dotnet test

# Client test and production build
cd web
pnpm test
pnpm build
```

The same commands run automatically in [`.github/workflows/ci.yml`](.github/workflows/ci.yml) for every push and pull request.

Manual smoke test:

1. Replay **Tour**, advance to the final explanation, and choose **Start guided practice**.
2. Begin the `LC-GUIDE` scenario and follow the six reactive coachmarks. The guide should advance only after each API mutation succeeds.
3. Finish with a resolved case and an audit history, then use **Practice again** to verify the scenario resets.

Core workflow smoke test:

1. Open case `LC-24017`.
2. Review all pending fields. The case should move from **Needs review** to **In progress** after the final decision.
3. Add a follow-up action. The case should move to **Follow-up required** and record two audit events.
4. Click the action checkbox to complete it. The case should return to **In progress** and the audit history should record both events.
5. Try to resolve a case with a pending required field or an open action. The API should return a validation message.

## API at a glance

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Lightweight health response. |
| `GET` | `/api/dashboard` | Queue metrics and recent cases. |
| `GET` | `/api/cases` | Search/filter the review queue. |
| `GET` | `/api/cases/{caseId}` | Full case workspace payload. |
| `PATCH` | `/api/cases/{caseId}/documents/{documentId}/fields/{fieldId}` | Verify or correct one extracted field. |
| `PATCH` | `/api/cases/{caseId}/status` | Update a workflow state with rule checks. |
| `POST` | `/api/cases/{caseId}/actions` | Add an open follow-up action. |
| `PATCH` | `/api/cases/{caseId}/actions/{actionId}/status` | Complete or reopen a follow-up action. |
| `POST` | `/api/documents/{documentId}/extract` | Run deterministic synthetic extraction. |
| `POST` | `/api/demo/practice-case` | Create or reset the isolated fictional guided-practice case. |

## Design decisions and optional extensions

The v1 portfolio release is deliberately complete around one workflow rather than imitating an enterprise CRM. This makes it easier to explain, test, and demonstrate confidently.

Possible future extensions—not prerequisites for running or presenting v1—are:

1. Add database migrations and a PostgreSQL connection-string option.
2. Add authentication only if a deployment scenario needs it.
3. Implement file upload and a real OCR adapter behind `IExtractionService`; keep keys in environment variables, never in the repository.
4. Replace ephemeral demo storage with PostgreSQL if persistent multi-user hosting becomes a requirement.

See the concise [product specification](docs/product-spec.md) and [LinkedIn-ready copy](docs/portfolio-copy.md).

## License

LumenCase is available under the [MIT License](LICENSE).
