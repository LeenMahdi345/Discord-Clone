<!--
Sync Impact Report
==================
Version change: (template / unversioned) → 1.0.0
Bump rationale: Initial ratification of a concrete constitution from the
  unfilled template. First versioned adoption ⇒ MAJOR baseline 1.0.0.

Modified principles:
  - [PRINCIPLE_1_NAME] → I. Simplicity First
  - [PRINCIPLE_2_NAME] → II. Real-Time Correctness
  - [PRINCIPLE_3_NAME] → III. Type Safety End-to-End
  - [PRINCIPLE_4_NAME] → IV. Security Basics
  - [PRINCIPLE_5_NAME] → V. Incremental Delivery
  - (new)             → VI. Testable Seams

Added sections:
  - Additional Constraints (technology & scope guardrails)
  - Development Workflow (quality gates)
  - Governance (amendment + versioning + compliance policy)

Removed sections: none (template placeholders replaced in place)

Templates requiring updates:
  - .specify/templates/plan-template.md ....... ✅ reviewed, no change needed
      (Constitution Check gate is generic and derives gates from this file)
  - .specify/templates/spec-template.md ....... ✅ reviewed, no change needed
  - .specify/templates/tasks-template.md ...... ✅ reviewed, no change needed
      (already supports incremental, independently-testable delivery + optional tests)

Follow-up TODOs: none
-->

# Discord Clone Constitution

## Core Principles

### I. Simplicity First

Prefer the smallest solution that satisfies the spec. Implementations MUST NOT
introduce speculative abstractions, generalized frameworks, or configuration for
needs that do not yet exist. No dependency may be added unless it appears in the
approved plan; introducing a library outside the plan requires a documented
amendment to the plan first.

**Rationale**: This is a student-built project. Every abstraction and dependency
is a maintenance and comprehension cost. YAGNI keeps the codebase reviewable and
the learning value high.

### II. Real-Time Correctness

The UI MUST reflect server state through reactive subscriptions. Manual polling,
timed refreshes, and full page reloads to obtain fresh data are PROHIBITED for
live data (messages, presence, call state). When server data changes, subscribed
clients MUST observe the change without user-initiated refresh.

**Rationale**: A chat and video app is defined by liveness. Polling is both a
correctness hazard (stale views) and a scalability hazard; reactive
subscriptions are the single source of truth for what the user sees.

### III. Type Safety End-to-End

TypeScript strict mode MUST be enabled across the entire codebase (frontend and
backend). Implicit `any`, unchecked casts, and disabling type checks (e.g.
`@ts-ignore`, `@ts-expect-error` without justification) are PROHIBITED. Database
access MUST go exclusively through typed schema definitions; raw or untyped
queries are not permitted.

**Rationale**: End-to-end types catch integration errors at compile time rather
than in production, which matters most across the client/server and app/database
boundaries where mismatches are otherwise invisible until runtime.

### IV. Security Basics

Every backend function MUST verify that the caller is authenticated before
performing work, and MUST verify that the caller is authorized for the specific
resource it touches (channel, message, call, or user record). Authorization
checks MUST be co-located with the data access they protect; a function that
reads or mutates a resource without an explicit access check is a defect.

**Rationale**: Authentication answers "who is this?"; authorization answers "may
they touch THIS?". Skipping either — or trusting the client to enforce it —
allows account takeover and cross-tenant data leaks.

### V. Incremental Delivery

The application MUST build and run after each user story is completed. The main
branch MUST never be left in a broken state: code that does not compile, fails
its smoke tests, or leaves the app unrunnable MUST NOT be merged to main. Each
user story is a self-contained slice that can be demonstrated on its own.

**Rationale**: A perpetually-runnable main branch means progress is always
demonstrable, regressions are caught immediately, and any story can be shipped or
graded as an MVP increment.

### VI. Testable Seams

Business logic MUST be separated from UI so that logic can be exercised without
rendering components. Critical flows — at minimum sending a message and joining a
call — MUST each have at least a smoke test that verifies the happy path
end-to-end.

**Rationale**: Logic entangled with UI can only be tested through slow, brittle
UI harnesses. Clean seams make the important behaviors cheap to test, and smoke
tests on critical flows guard the paths whose failure makes the product unusable.

## Additional Constraints

- **Language & typing**: TypeScript with `strict: true` is mandatory (see
  Principle III). Compiler and linter warnings introduced by a change MUST be
  resolved before merge.
- **Data access**: All persistence goes through typed schema definitions; schema
  is the contract for stored data.
- **Dependencies**: The dependency set is defined by the plan. Adding, removing,
  or upgrading a dependency across a major version requires a plan update.
- **Real-time transport**: Live data uses subscription-based transport; no
  polling fallbacks for live views without an explicit, documented exception.

## Development Workflow

- **Constitution gate**: `/speckit-plan` MUST run the Constitution Check against
  these principles before Phase 0 and again after Phase 1 design. Violations go
  in the plan's Complexity Tracking table with justification, or the design is
  revised.
- **Per-story quality gate**: Before a user story is marked complete, the app
  MUST build, run, and pass the smoke tests for critical flows.
- **Review**: Every change is reviewed against these principles. A reviewer MUST
  reject changes that add unplanned dependencies, introduce polling for live
  data, weaken typing, or omit authentication/authorization checks.

## Governance

This constitution supersedes other development practices for this project. When a
practice conflicts with a principle here, the principle wins.

- **Amendments**: Proposed via a change to this file, describing the change, its
  rationale, and any migration impact on existing code or templates. An amendment
  takes effect once merged to main.
- **Versioning**: This document is versioned with semantic versioning.
  - MAJOR: backward-incompatible governance changes or principle
    removals/redefinitions.
  - MINOR: a new principle or section, or materially expanded guidance.
  - PATCH: clarifications, wording, and non-semantic refinements.
- **Compliance review**: PRs and reviews MUST verify compliance with these
  principles. Any accepted deviation MUST be documented (in the plan's Complexity
  Tracking table or the PR description) with justification and, where relevant, a
  remediation plan.

**Version**: 1.0.0 | **Ratified**: 2026-07-14 | **Last Amended**: 2026-07-14
