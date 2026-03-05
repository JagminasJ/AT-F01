---
name: Ticket Health Feature Plan
overview: "A detailed project plan for the first feature of an Autotask PSA integration platform: a Ticket Health application that pulls open and recently closed tickets for all technical resources on a schedule (and ad-hoc), evaluates them against technician guidelines with rule-based and optional AI analysis, and exposes results via reports and a dashboard—deployed on Northflank from GitHub with local cached storage."
todos: []
isProject: false
---

# Ticket Health Feature — Detailed Project Plan

This plan is intended for implementation by Cursor AI agents. It covers the first feature of a larger Autotask PSA integration system: **Ticket Health** — pulling ticket data for technical resources, assessing health against guidelines, and surfacing results via reports and a dashboard.

---

## 1. Scope and context

- **Feature**: Ticket Health — aggregate and assess “open” and “recently closed” (e.g. closed within 7 days) tickets assigned to **all technical resources**.
- **Platform**: Part of a larger system that will eventually host many Autotask-related features; this feature should be structured so it can be extended or composed later.
- **Hosting**: Application (backend + optional workers) and frontend on **Northflank**, deployed from a **GitHub** repository.
- **Data source**: **Autotask REST API** (live) as primary; data warehouse can be considered later if API limits or latency become an issue (post–beta).
- **Guidelines**: A **technician guidelines document** (to be placed in the project folder) is the **primary source of truth** for what “healthy” means; the app should parse/embed these and drive rule-based checks from them, with optional AI only for ambiguous cases.

**Critical — credentials and security**

- The API credentials and base URL you provided must **never** be committed to the repo or hardcoded.
- Store them only as **Northflank secrets** (e.g. `AUTOTASK_API_BASE_URL`, `AUTOTASK_USER`, `AUTOTASK_SECRET`, `AUTOTASK_INTEGRATION_CODE`, `AUTOTASK_TRACKING_ID`) and reference via environment variables.
- Rotate the shared secret after this planning phase; treat the values you pasted as compromised.

---

## 2. High-level architecture

```mermaid
flowchart LR
  subgraph external [External]
    AT[(Autotask REST API)]
    GH[GitHub Repo]
  end
  subgraph northflank [Northflank]
    subgraph app [Ticket Health App]
      Scheduler[Scheduler 10pm local]
      Pull[Data Pull Job]
      Health[Health Engine]
      API[App API]
      Store[(Local Store)]
    end
    Frontend[Dashboard Frontend]
  end
  GH -->|CI/CD| northflank
  Pull -->|Query| AT
  Pull -->|Read/Write| Store
  Scheduler -->|Trigger| Pull
  Health -->|Read| Store
  Health -->|Optional AI| AI[AI Agent]
  API -->|Read| Store
  Frontend -->|HTTP| API
```



- **Scheduler**: Triggers data pull at 10:00 PM **local time** (timezone must be configurable, e.g. env `TZ` or `SCHEDULE_TIMEZONE`).
- **Data pull**: Fetches tickets (and related entities) from Autotask, writes/updates **local store**; can be run on schedule or **ad-hoc** (e.g. API endpoint or Northflank job).
- **Health engine**: Reads from local store + guidelines document; applies **rule-based** checks first; optionally sends only uncertain or complex cases to an **AI agent** to minimize tokens.
- **App API**: Serves dashboard and report generation; reads from local store (and possibly health results store).
- **Local store**: API remains source of truth; local data is a **cache** updated on each successful pull (and optionally on ad-hoc refresh).

---

## 3. Autotask API usage

Reference: [ATSwagger.json](c:\Cursor\Projects\AT-F01 Ticket health\ATSwagger.json) and [Autotask REST API documentation](https://www.autotask.net/help/developerhelp/Content/APIs/REST/REST_API_Home.htm).

**Authentication (every request)**

- Headers: `ApiIntegrationCode`, `UserName`, `Secret`.
- Optional: `ImpersonationResourceId` for user-context operations.
- Base URL: configurable (e.g. `https://webservices15.autotask.net/atservicesrest`); path prefix `/V1.0/`.

**Relevant endpoints**


| Purpose                  | Method | Endpoint                                                  | Notes                                                                                                                                       |
| ------------------------ | ------ | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Tickets (list/query)     | POST   | `/V1.0/Tickets/query`                                     | Body: `QueryModel` (filter, maxRecords, includeFields)                                                                                      |
| Ticket by ID             | GET    | `/V1.0/Tickets/{id}`                                      | Single ticket                                                                                                                               |
| Resources (technical)    | POST   | `/V1.0/Resources/query`                                   | Filter by `isActive`, optionally `resourceType` or role (see below)                                                                         |
| Ticket notes             | POST   | `/V1.0/TicketNotes/query` or GET                          | `/V1.0/Tickets/{parentId}/Notes`                                                                                                            |
| Time entries for ticket  | POST   | `/V1.0/TimeEntries/query`                                 | Filter by `ticketID`                                                                                                                        |
| Service calls for ticket | GET    | `/V1.0/ServiceCalls/{parentId}/Tickets` or query junction | ServiceCall ↔ Ticket link; need to resolve “tickets by resource” then “service calls for those tickets” or use junction entity if available |


**Query model (from Swagger)**

- `filter`: array of `Filter` objects; each has `op`, `field`, `value`, `udf`, `items` (nested filters).
- `maxRecords`: cap results (Autotask may impose a max, e.g. 500).
- `includeFields`: optional list of field names to return.

**Ticket filter strategy**

- **Open tickets**: e.g. `status` not in “closed” status value(s) — status is integer; closed status ID(s) must be resolved from Autotask or entityInformation/fields.
- **Recently closed**: e.g. `status` in closed status(es) AND `completedDate` (or equivalent) within last 7 days.
- **Assigned to technical resources**: filter `assignedResourceID` in list of technical resource IDs (obtained from Resources query).

**Technical resources**

- Autotask [ResourceModel](c:\Cursor\Projects\AT-F01 Ticket health\ATSwagger.json) has `resourceType`, `isActive`, and role-related IDs (e.g. `defaultServiceDeskRoleID`). There is no single “isTechnical” field in the snippet; “technical” is likely defined by:
  - **Option A**: Config list of resource IDs (e.g. env or config file listing technical resource IDs).
  - **Option B**: Query Resources with `isActive = true` and filter by `resourceType` or role (e.g. Service Desk Role) if your org maps “technical” to that.
- **Recommendation**: Implement Option A first (explicit list of technical resource IDs in config/secrets), then add Option B as an alternative if you have a stable Autotask convention for technical vs non-technical.

**Pagination**

- Use `pageDetails` in response and `maxRecords` / multiple requests to page through large result sets without hitting response limits.

**Important ticket/related fields for health (from TicketModel and related)**

- Ticket: `id`, `ticketNumber`, `title`, `status`, `assignedResourceID`, `dueDateTime`, `completedDate`, `createDate`, `description`, `resolution`, `priority`, `lastActivityDate`, and any UDFs used in your process.
- Notes: from TicketNotes (or Tickets/{id}/Notes): content, dates, creator — for “notes” health rules.
- Time entries: `ticketID`, `hoursWorked`, `dateWorked`, `startDateTime`, `endDateTime` — for “time entry” and due-date vs work logic.
- Service calls: `startDateTime`, `endDateTime`, status; link to ticket via ServiceCalls/{parentId}/Tickets or junction — for “due date coinciding with service calls” and activity.

---

## 4. Data pull design

**When**

- **Scheduled**: 10:00 PM local time — implement with a cron-like scheduler (e.g. Northflank cron job, or in-process scheduler with `TZ`/`SCHEDULE_TIMEZONE`).
- **Ad-hoc**: Triggered via API (e.g. `POST /admin/sync` or `POST /jobs/pull`) or Northflank manual job run; optional auth to restrict who can trigger.

**What to pull**

- **Per run**:
  1. Resolve **technical resource IDs** (from config or Resources query).
  2. Query **Tickets** with filter: (open OR (closed AND completedDate in last 7 days)) AND assignedResourceID in technical list. Request all fields needed for reporting and health (includeFields or default full entity).
  3. For each ticket (or batched): **Notes** (Tickets/{id}/Notes or TicketNotes query by ticket id), **TimeEntries** (query by ticketID), **ServiceCalls** linked to ticket (via child or junction entity).
- **Optional**: Cache lookups (e.g. status labels, resource names) from entityInformation/fields or small reference tables to reduce calls and improve report labels.

**Idempotency and incremental behavior**

- Use **last pull timestamp** or “full refresh” flag: either full replace of local ticket set for the in-scope filters, or merge by ticket `id` and update existing + append new. Deleted tickets (e.g. removed from scope) can be dropped or soft-deleted in local store depending on report needs.

---

## 5. Local storage design

**Requirements**

- Local to Northflank instance (no external DB required for v1).
- API is source of truth; local data is a cache updated on pull.
- Easily parsable by the app and by AI agents (e.g. for optional narrative analysis).
- Efficient for reads (dashboard, reports) and for health engine (filter by resource, status, date).

**Options**

- **Markdown-KV / markdown-based**: Human-readable, AI-friendly; querying and indexing (e.g. “all tickets for resource X”) can be awkward and may require loading then filtering in memory. Good for small datasets and for feeding chunks to AI.
- **Structured JSON (file per ticket or per day)**: Simple, parsable, no DB; same query limitations unless you add an index layer.
- **SQLite**: Single file, no separate server, SQL for filtering/aggregation, good for dashboard and reports; still “local to instance.” Content can be exported to JSON or Markdown for AI if needed.
- **JSON + SQLite hybrid**: Raw payloads in JSON (or compressed JSON) for audit/AI; SQLite for normalized/denormalized tables for app queries and health engine.

**Recommendation**

- **Primary**: **SQLite** for the main app and health engine (tickets, notes, time entries, service calls, health results) with a clear schema. Enables:
  - Efficient queries (by resource, status, date range, health result).
  - Simple backups (copy DB file) and portability.
- **Optional**: Export “ticket + related” as **JSON or Markdown** (e.g. one file per ticket or one report file per run) for AI consumption and audit; generated on-demand or after each pull.
- If you later need **Markdown-KV** specifically for an AI pipeline, add a step that writes a Markdown-KV representation from SQLite (or from the same JSON you persist) so the app still uses SQLite as the main store.

**Schema (conceptual)**

- Tables (or equivalent): `tickets`, `ticket_notes`, `time_entries`, `service_calls` (or `ticket_service_calls`), `health_results` (ticket_id, pass/fail, reasons, rule_hits, ai_summary if any), `sync_metadata` (last_run, status, counts). Store enough from Autotask to support reports and health rules without re-calling the API for every view.

---

## 6. Health assessment design

**Inputs**

- **Guidelines document**: Place in repo (e.g. `docs/technician-guidelines.md` or similar); agents must parse or load this and derive rules where possible (e.g. “due date must not be in the past”, “must have time entry within X days”).
- **Per-ticket data**: From local store (ticket, notes, time entries, service calls).

**Strategy: rule-first, AI optional**

- **Phase 1 — Rule-based**: Implement all checks that can be expressed as deterministic rules from the guidelines and from field values, e.g.:
  - Due date in the past (for open tickets).
  - Due date vs service call dates (e.g. due date coinciding with or after service call end).
  - Status in allowed set for “open” or “recently closed”.
  - Presence/recency of time entries.
  - Presence/recency of notes (if specified in guidelines).
  - Other guideline-derived rules (e.g. required fields, escalation rules).
- **Phase 2 — Optional AI**: Only for cases that remain ambiguous (e.g. narrative in notes, or rules that explicitly say “review by AI”). Send minimal context (e.g. ticket summary + notes snippet) to an AI agent and store a short pass/fail + reason. Design so AI can be disabled for beta to minimize cost and latency.

**Output**

- **Per ticket**: Pass / Fail; **reasons** (list of rule IDs or short text) for pass/fail, and optional AI summary.
- Store in local store (`health_results`) and optionally in the same JSON/Markdown export used for AI so reports and dashboard can show “why” without re-running health.

**Guidelines document**

- Until the document is in the folder, the plan assumes a single **guidelines document** (e.g. Markdown) that will be placed in the project and referenced by path in config. The health engine should be implemented to **load rules from that document** (and/or from a compiled representation generated from it) so that future guideline changes can be reflected by updating the doc and re-running or re-assessing.

---

## 7. Reports and dashboard

**Generated reports**

- **Content**: Ticket list (for in-scope filters) with health result (pass/fail), reasons, and key fields (ticket number, title, resource, status, due date, time entry summary, service call summary, etc.).
- **Formats**: At least one machine- and human-friendly format (e.g. **PDF** or **HTML** for sharing, and **CSV/Excel** for data). Optional: scheduled report generation (e.g. after 10 PM pull) and storage or email.
- **Trigger**: On-demand via API (e.g. `GET /reports/ticket-health?from=...&to=...&format=pdf`) and optionally on a schedule.

**Dashboard (frontend)**

- **Style**: Dashboard-style — summary cards (e.g. pass/fail counts, by resource, by status), filters (date range, resource, status), and a list/detail view of tickets with health and reasons.
- **Data**: Served by the app API from local store (and health results); no direct Autotask calls from the browser.
- **Tech**: Any standard stack (e.g. React/Vue/Svelte + Node or static export); host as a separate Northflank service or same service with static assets, depending on repo layout.

---

## 8. Repo structure and Northflank deployment

**Repo layout (suggestion)**

- **Monorepo** with clear boundaries, e.g.:
  - `backend/` or `api/` — scheduler, pull job, health engine, REST API, SQLite access.
  - `frontend/` — dashboard app (separate build context for Northflank).
  - `docs/` — technician guidelines document and any rule specs.
  - `shared/` or `contracts/` — types/schemas shared between backend and frontend (e.g. ticket, health result).
- Alternative: separate repos for backend and frontend; Northflank can link two services to two repos or two paths.

**Northflank**

- **Build**: From GitHub; branch and path for each service (e.g. build `backend` from `./backend`, `frontend` from `./frontend`). Use Northflank’s “Build code from a Git repository” with build context paths for a monorepo.
- **Secrets**: Store all Autotask credentials and any AI API keys as Northflank secrets; inject as env vars. Never commit secrets.
- **Scheduling**: Use Northflank cron/scheduled job for 10 PM local (e.g. `0 22` * * * with correct timezone) to trigger the data-pull job or an endpoint that runs the pull.
- **Ad-hoc pull**: Expose an endpoint (or a Northflank “Run” job) that triggers the same pull logic; protect with auth if needed.

**Timezone**

- Configure 10 PM “local” via `TZ` (e.g. `America/Chicago`) or a single `SCHEDULE_TIMEZONE` env so the scheduler runs at the correct local time.

---

## 9. Implementation order (for agents)

1. **Repo and config**
  - Create repo structure (backend, frontend, docs).  
  - Add config/env schema (Autotask URL, credentials, technical resource IDs or Resource query params, timezone, storage path).  
  - Document that credentials come only from env (Northflank secrets).
2. **Autotask client**
  - Implement authenticated client (headers from env).  
  - Implement QueryModel/Filter for Tickets, Resources, TicketNotes, TimeEntries, ServiceCalls (or junction).  
  - Add pagination and error handling; respect rate limits if documented.
3. **Technical resources**
  - Resolve list of technical resource IDs (config list or Resources query); cache in memory or in local store for the pull.
4. **Data pull job**
  - Implement full pull: tickets (open + closed last 7 days, assigned to technical resources), then notes/time entries/service calls per ticket (or batched).  
  - Wire to scheduler (10 PM local) and ad-hoc trigger.
5. **Local storage**
  - Implement SQLite schema and write path (upsert tickets, notes, time entries, service calls; sync_metadata).  
  - Implement read path for API and health engine.
6. **Guidelines and health engine**
  - Load guidelines document from repo path.  
  - Implement rule-based checks (due date, status, time entries, notes, service calls vs due date).  
  - Persist health results (pass/fail + reasons) in SQLite.  
  - Optional: AI path for remaining cases; store result with minimal token usage.
7. **App API**
  - Endpoints: tickets list (with filters), ticket detail, health results, report generation (PDF/HTML/CSV), ad-hoc pull trigger.  
  - All reads from local store.
8. **Reports**
  - Generate report from local data (and health results); support at least one export format and on-demand trigger.
9. **Dashboard frontend**
  - Summary views, filters, ticket list and detail with health and reasons; consume App API only.
10. **Northflank**
  - Configure services (backend + frontend), secrets, and scheduled job for 10 PM local; document GitHub → Northflank flow.

---

## 10. Post–beta and flexibility

- **API limits / data warehouse**: If rate limits or latency become an issue, introduce a data warehouse or bulk export and have the pull job read from that instead of (or in addition to) live API; same local store and health pipeline can remain.
- **AI vs rule-only**: Keep the health engine modular so you can switch to “full AI analysis” per ticket if you later find it improves accuracy and accept the token cost; the plan does not assume AI is required for MVP.
- **Guidelines changes**: Design so updating the guidelines document (and optionally re-running health or re-parsing rules) is the main way to change behavior without code changes where possible.

---

## 11. References

- [ATSwagger.json](c:\Cursor\Projects\AT-F01 Ticket health\ATSwagger.json) — paths and models: Tickets (182318+), Resources (138903+), TicketNotes (177273+), TimeEntries (188970+), ServiceCalls (147785+), QueryModel/Filter (195464+, 224482+), TicketModel (195611+), ResourceModel (216986+), ServiceCallModel (218362+), TimeEntryModel (223605+).
- [Autotask REST API](https://www.autotask.net/help/developerhelp/Content/APIs/REST/REST_API_Home.htm) — auth, best practices, limits.
- Northflank: Build from Git (path-based contexts), secrets, cron jobs — see Northflank docs for “Build code from a Git repository” and scheduling.

This plan is ready for Cursor AI agents to implement step-by-step; start with repo setup and Autotask client, then data pull, storage, health engine, API, reports, and dashboard, and finally Northflank and scheduling.