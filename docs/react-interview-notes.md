# React and TypeScript interview notes

This project is intentionally structured so Ofir can explain it without pretending to be a long-time React specialist.

## The short explanation

LumenCase has a small React application. `App.tsx` owns the selected case and the current filters. Data-loading functions live in `src/api/client.ts`, presentational components receive typed props, and write operations refresh the selected case plus the dashboard/list so the screen stays consistent.

## Concepts used here

| Concept | Where it appears | Plain-language explanation |
| --- | --- | --- |
| Component | `CaseList`, `CaseDetail`, `Dashboard` | A reusable UI function that receives data and returns part of the screen. |
| Props | Component parameter types | Inputs passed from a parent to a child; TypeScript checks their shape. |
| State | `useState` in `App.tsx` | Data that can change while a user uses the app, such as filters or selected case. |
| Effect | `useEffect` in `App.tsx` | Code that synchronizes the UI with an outside system, here the API. |
| Derived UI | Counts and filtered list | Values calculated from state/data rather than stored separately. |
| Union type | `CaseStatus`, `FieldDecision` | A finite set of allowed strings that prevents invalid values. |
| Custom hook | `useProductTour` | Reusable state and side-effect logic that opens the tour once, persists dismissal, and exposes a replay action. |
| Portal | `ProductTour` | Renders the guided overlay at the document root so parent layout and overflow rules cannot clip it. |

## How the guided tour works

`App.tsx` waits until the dashboard and selected case have loaded before enabling the tour. `useProductTour` checks one versioned `localStorage` key, opens automatically for a first-time visitor, and remembers Skip or completion. The header still exposes `startTour`, so the walkthrough can always be replayed.

`ProductTour` keeps the current step in state. Each step points to a stable `data-tour` attribute instead of a fragile visual selector. The component measures that target with `getBoundingClientRect`, scrolls it into view, chooses a callout side that fits the viewport, and renders the dimmed spotlight through a React portal. Resize and scroll listeners keep the arrow and spotlight aligned. Keyboard users can navigate with the arrow keys or exit with Escape.

A concise interview explanation is: “I built the onboarding without adding a tour library. The component owns navigation and geometry, while a small custom hook owns first-visit persistence. I used stable data attributes for targets and a portal so the overlay is independent of the page layout.”

## How the hands-on practice reacts to real work

The last explanation step calls a real `POST /api/demo/practice-case` endpoint. The backend recreates one isolated synthetic case, `LC-GUIDE`, so the exercise starts consistently without changing the four normal seed cases. `App.tsx` selects the returned case and opens `PracticeGuide`.

The practice guide does not advance on a timer. Its current instruction is derived from the latest typed `CaseDetail` returned by the API: pending invoice number, pending date, corrected total, open action, completed action, and resolved status. Every successful child mutation updates the parent case, React renders the next derived instruction, and the coachmark moves to the next stable `data-practice` target. The follow-up form is prefilled only for this practice case, letting the visitor review and confirm a safe example rather than type repetitive demo data.

A concise interview explanation is: “The informational tour is state-driven, but the hands-on guide is server-state-driven. It waits for actual API responses and derives the next instruction from the case, so a failed save cannot falsely advance the walkthrough. The practice endpoint is idempotent for one dedicated synthetic reference, which makes the demo repeatable.”

## A confident interview framing

> “I wanted a project that connects my CRM and integration background to current frontend practices. I used React with TypeScript for a focused review workflow. The application state stays deliberately simple: the parent owns the selected case and filters, children receive typed props, and API mutations reload the affected server data. I can explain each piece, and I chose small components over premature state-management libraries.”

## Things to explore next

1. Add React Router when a second page is truly needed.
2. Replace manual request state with TanStack Query and compare the trade-offs.
3. Add a form library only after the current controlled form feels repetitive.
4. Write component tests around the field-review interaction.
