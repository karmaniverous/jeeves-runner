---
title: Architecture
---

# Architecture

High-level architectural overview of `jeeves-runner` for contributors and advanced users.

## Design Principles

1. **Graph-aware, domain-agnostic** — The runner knows about sources, sinks, datastores, queues, and processes. It does not know about "emails" or "meetings."
2. **SQLite is the source of truth** — Jobs, runs, state, and queues all live in a single SQLite database.
3. **Two execution modes** — Script jobs spawn child processes; session jobs dispatch to the OpenClaw Gateway.
4. **File + table duality** — Datastores that produce artifacts for indexing or serving use the filesystem; operational state uses SQLite.
5. **Schedule-driven** — All job execution is driven by cron expressions with prime-offset scheduling to spread load.

---

## System Architecture

![System Architecture](../assets/system-architecture.png)

The runner consists of several layered components:

- **Configuration Layer** — Zod-validated config with sensible defaults
- **Scheduler Layer** — Cron registry, job reconciliation, and execution dispatching
- **Execution Layer** — Script executor (child processes) and session executor (Gateway dispatch)
- **Persistence Layer** — SQLite database with jobs, runs, state, state_items, queues, and queue_items tables
- **API Layer** — Fastify HTTP server for job management and monitoring
- **Client API** — Programmatic access to state and queue operations
- **Notification Layer** — Slack integration for job completion alerts

---

## Job Lifecycle

![Job Lifecycle](../assets/job-lifecycle.png)

Jobs transition through these states:

1. **Disabled** — Job exists but will not be scheduled
2. **Idle** — Job is enabled and waiting for the next cron trigger
3. **Scheduled** — Cron has fired; job is queued for execution
4. **Running** — Executor is actively running the job
5. **OK** — Job completed successfully (exit code 0)
6. **Error** — Job failed (non-zero exit code or exception)
7. **Timeout** — Job exceeded its configured timeout

### Overlap Policy

Each job has an `overlap_policy`:

- **skip** (default) — If the job is already running when the next cron fires, the new run is skipped
- **allow** — Multiple instances can run concurrently

---

## Data Flow

![Data Flow](../assets/data-flow.png)

### Job Registration

Jobs are registered via the `jeeves-runner add-job` CLI command or programmatically via a seed script (e.g., `scripts/seed-jobs.ts`). Registration upserts into the SQLite `jobs` table — the database is the live source of truth.

### Execution Pipeline

1. **Cron Registry** fires at the scheduled time
2. **Scheduler** checks overlap policy and concurrency limits
3. **Executor** dispatches the job:
   - **Script jobs**: spawns a child process with the configured script path
   - **Session jobs**: calls the OpenClaw Gateway `/tools/invoke` endpoint with `sessions_spawn`
4. **Run record** is written to the `runs` table with status, duration, exit code, stdout/stderr
5. **Notifications** are sent via Slack if configured (per-job or default channels)

### State and Queue Tables

Scripts can persist state and exchange data through the runner's client API:

- **State tables** — Scalar key-value store (`state`) with optional TTL, plus collection state (`state_items`) for tracking sets of items. Scripts use `getState`/`setState`/`deleteState` for scalar state and `hasItem`/`getItem`/`setItem`/`deleteItem`/`countItems`/`pruneItems`/`listItemKeys` for collection state.
- **Queue tables** — Queue metadata (`queues`) with dedup config and retention, plus ordered queue items (`queue_items`) with claim semantics. Producers enqueue items; consumers claim and complete them. Used for inter-process data passing.

---

## SQLite Schema

### `jobs` Table

Stores job configuration. Registered via CLI or seed script, mutable via API.

| Column | Type | Description |
| --- | --- | --- |
| `id` | TEXT PK | Unique job identifier |
| `name` | TEXT | Human-readable name |
| `schedule` | TEXT | Cron expression |
| `script` | TEXT | Absolute path to executable script |
| `type` | TEXT | `script` or `session` |
| `enabled` | INTEGER | 1 = enabled, 0 = disabled |
| `timeout_ms` | INTEGER | Timeout in milliseconds (null = no timeout) |
| `overlap_policy` | TEXT | `skip` or `allow` |
| `on_failure` | TEXT | Slack channel for failure alerts |
| `on_success` | TEXT | Slack channel for success alerts |
| `source_type` | TEXT | `path` (file reference) or `inline` (script content) |
| `description` | TEXT | Human-readable description |
| `output_channel` | TEXT | Slack channel ID for stdout relay |
| `env` | TEXT | JSON `Record<string, string>` — per-job env vars (script-type only) |
| `args` | TEXT | JSON `string[]` — per-job CLI arguments (script-type only) |

### `runs` Table

Stores execution history. Automatically pruned based on `runRetentionDays`.

| Column | Type | Description |
| --- | --- | --- |
| `id` | INTEGER PK | Auto-increment run ID |
| `job_id` | TEXT FK | References `jobs.id` |
| `status` | TEXT | `pending`, `running`, `ok`, `error`, `timeout`, or `skipped` |
| `started_at` | TEXT | ISO 8601 timestamp |
| `finished_at` | TEXT | ISO 8601 timestamp |
| `duration_ms` | INTEGER | Execution duration |
| `exit_code` | INTEGER | Process exit code |
| `tokens` | INTEGER | LLM token count (session jobs only) |
| `result_meta` | TEXT | JSON from `JR_RESULT` output line |
| `error` | TEXT | Error message if execution failed |
| `stdout_tail` | TEXT | Last N lines of stdout |
| `stderr_tail` | TEXT | Last N lines of stderr |
| `trigger` | TEXT | `schedule` or `manual` |

### `state` Table

Scalar key-value store for script operational state.

| Column       | Type | Description                         |
| ------------ | ---- | ----------------------------------- |
| `namespace`  | TEXT | Logical grouping (typically job ID) |
| `key`        | TEXT | State key                           |
| `value`      | TEXT | JSON-encoded value                  |
| `expires_at` | TEXT | Optional TTL timestamp              |

### `state_items` Table

Collection state for tracking sets of items within a namespace. FK to `state(namespace, key)`.

| Column       | Type    | Description                         |
| ------------ | ------- | ----------------------------------- |
| `namespace`  | TEXT PK | Logical grouping (typically job ID) |
| `key`        | TEXT PK | Collection key                      |
| `item_key`   | TEXT PK | Individual item identifier          |
| `value`      | TEXT    | JSON-encoded value                  |
| `created_at` | TEXT    | Creation timestamp                  |
| `updated_at` | TEXT    | Last update timestamp               |

### `queues` Table

Queue-level metadata including deduplication and retention configuration.

| Column | Type | Description |
| --- | --- | --- |
| `id` | TEXT PK | Queue identifier |
| `name` | TEXT | Human-readable queue name |
| `description` | TEXT | Queue description |
| `dedup_expr` | TEXT | JSONPath expression for dedup key extraction |
| `dedup_scope` | TEXT | `pending` (pending/processing only) or `all` (includes done) |
| `max_attempts` | INTEGER | Maximum attempts, the first included (default 1: no retry) |
| `retention_days` | INTEGER | Days to retain completed items (default 7) |
| `created_at` | TEXT | Creation timestamp |

### `queue_items` Table

Ordered message queue with claim semantics.

| Column | Type | Description |
| --- | --- | --- |
| `id` | INTEGER PK | Auto-increment |
| `queue_id` | TEXT FK | References `queues.id` |
| `payload` | TEXT | JSON-encoded payload |
| `status` | TEXT | `pending`, `processing`, `done`, or `failed` |
| `dedup_key` | TEXT | Computed at enqueue time via queue's `dedup_expr` |
| `priority` | INTEGER | Priority (higher = first, default 0) |
| `attempts` | INTEGER | Number of attempts so far |
| `max_attempts` | INTEGER | Override for queue-level max (default 1) |
| `error` | TEXT | Error message on failure |
| `created_at` | TEXT | Enqueue timestamp |
| `claimed_at` | TEXT | Claim timestamp |
| `finished_at` | TEXT | Completion/failure timestamp |

---

## Gateway Integration

Session-type jobs delegate execution to the OpenClaw Gateway:

1. Runner reads the gateway `url` and `tokenPath` from config
2. On trigger, the session executor calls `POST /tools/invoke` with `sessions_spawn`
3. The gateway creates an isolated agent session that executes the task
4. The runner polls the gateway until the session ends, then records the run:
   - `ok` when the session ended `done`, or has dropped off the gateway's session list after ending
   - `error` when it ended `failed`, `interrupted` or `killed`, and for a setup, spawn or gateway error
   - `timeout` when it ended `timeout`, or wasn't seen to end within the job's timeout

   A run whose session was seen to end also has its session key, and its token count when the gateway reports one. A run that isn't `ok` alerts the job's failure channel, when one is set

The session is spawned with `expectsCompletionMessage: false`: its final reply stays in its own transcript and is not handed to the main session, which would otherwise spend a turn on every run. A prompt whose result matters must name a file to write it to. The session has no `message` tool, so a result that should be posted needs a script job that dispatches the session and posts the result itself.

**Requirement:** The gateway must have `sessions_spawn` in `gateway.tools.allow` (it is on the default HTTP deny list).
