# AGENTS.md

## Cursor Cloud specific instructions

This is the **Ticket Health** feature of the AT-F01 Autotask PSA integration platform. It is a pnpm monorepo with three workspace packages: `backend`, `frontend`, and `shared`.

### Architecture

- **Backend** (`backend/`): Node.js + TypeScript + Express + SQLite (via `better-sqlite3`). Autotask REST API client, data sync job, health assessment engine, REST API.
- **Frontend** (`frontend/`): React 19 + Vite + Tailwind CSS v4. Dashboard, ticket list, and ticket detail views.
- **Shared** (`shared/`): TypeScript type definitions and health rule constants shared between backend and frontend.

### Running the application

- `pnpm dev` — starts both backend (port 3001) and frontend (port 5173) concurrently.
- `pnpm dev:backend` — backend only; `pnpm dev:frontend` — frontend only.
- Frontend proxies `/api` requests to `http://localhost:3001` via Vite dev server proxy.
- Backend uses `tsx watch` for hot reload during development.

### Key commands

| Command | Description |
|---------|-------------|
| `pnpm lint` | TypeScript type-checking across all packages |
| `pnpm test` | Run vitest tests (backend) |
| `pnpm build` | Build shared → backend → frontend for production |
| `pnpm typecheck` | Alias for lint (tsc --noEmit) |

### Environment

- Requires a `.env` file at the workspace root (see `.env.example`).
- The `AUTOTASK_API_SECRET` value contains a `$` character; it **must** be single-quoted in the `.env` file to prevent dotenv variable expansion.
- SQLite database is created at the path specified by `SQLITE_DB_PATH` (default `./data/ticket-health.db`, relative to `backend/` CWD).
- The cron schedule is `0 22 * * *` in the `SCHEDULE_TIMEZONE` (default `America/Chicago`).

### Gotchas

- The `pnpm install` step requires `pnpm.onlyBuiltDependencies` in the root `package.json` to allow native builds for `better-sqlite3` and `esbuild`. This is already configured.
- The first data sync (`POST /api/sync/trigger`) can take 5–10+ minutes because it pulls all open + recently-closed tickets plus notes/time entries/service calls per ticket from the live Autotask API. This is expected.
- The `shared` package must be built (`pnpm --filter shared build`) before the backend or frontend can compile. The `pnpm build` script handles the correct order.
- Autotask API credentials are **never** committed to the repo; they must be provided via environment variables (or Northflank secrets in production).
- When writing the `.env` file programmatically (e.g. from injected Cursor Cloud secrets), the `AUTOTASK_API_SECRET` value **must** be single-quoted because it contains `$` which dotenv interprets as variable expansion. Use Python or similar to write the file safely rather than shell heredocs.
- The SQLite database path `./data/ticket-health.db` is relative to the `backend/` directory (pnpm runs the backend process with CWD = `backend/`), so the file ends up at `backend/data/ticket-health.db`.
- The Autotask API uses status code `5` for "Complete". The closed-ticket query filters by `status = 5` and `completedDate` within the last 7 days.
- Autotask ticket status IDs are integers (not strings). Common values observed: 1 = New, 5 = Complete, 8 = In Progress, 25/27/30/47/48/55 = various custom statuses. The TicketList UI maps a few known ones to labels; others display as "Status {id}".
