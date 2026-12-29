# Jeeves Runner 🎩

[![npm version](https://img.shields.io/npm/v/@karmaniverous/jeeves-runner.svg)](https://www.npmjs.com/package/@karmaniverous/jeeves-runner) ![Node Current](https://img.shields.io/node/v/@karmaniverous/jeeves-runner) [![license](https://img.shields.io/badge/license-BSD--3--Clause-blue.svg)](https://github.com/karmaniverous/jeeves-runner/tree/main/LICENSE.md)

Graph-aware job execution engine with SQLite state. Part of the [Jeeves platform](#the-jeeves-platform).

## Monorepo Structure

This repository is a monorepo containing four packages:

| Package | npm | Description |
| --- | --- | --- |
| [`packages/core`](packages/core) | [`@karmaniverous/jeeves-runner-core`](https://www.npmjs.com/package/@karmaniverous/jeeves-runner-core) | Endpoint catalog (`RUNNER_CATALOG`), OpenAPI document, config schema and types |
| [`packages/sdk`](packages/sdk) | [`@karmaniverous/jeeves-runner-sdk`](https://www.npmjs.com/package/@karmaniverous/jeeves-runner-sdk) | Typed client for the HTTP API |
| [`packages/service`](packages/service) | [`@karmaniverous/jeeves-runner`](https://www.npmjs.com/package/@karmaniverous/jeeves-runner) | Job execution engine |
| [`packages/openclaw`](packages/openclaw) | [`@karmaniverous/jeeves-runner-openclaw`](https://www.npmjs.com/package/@karmaniverous/jeeves-runner-openclaw) | OpenClaw plugin |

## What It Does

jeeves-runner schedules and executes jobs, tracks their state in SQLite, and exposes full CRUD management and monitoring via a REST API. It replaces both n8n and Windows Task Scheduler as the substrate for data flow automation.

**Key properties:**

- **Domain-agnostic.** The runner knows graph primitives (source, sink, datastore, queue, process, auth), not business concepts. "Email polling" and "meeting extraction" are just jobs with scripts.
- **SQLite-native.** Job definitions, run history, state, and queues live in a single SQLite file. No external database, no Redis.
- **Zero new infrastructure.** One Node.js process, one SQLite file. Runs as a system service via NSSM (Windows) or systemd (Linux).
- **Scripts as config.** Job scripts live outside the runner repo at configurable absolute paths. The runner is generic; the scripts are instance-specific.

## Architecture

![System Architecture](packages/service/assets/system-architecture.png)

### Stack

| Component         | Technology                                     |
| ----------------- | ---------------------------------------------- |
| Runtime           | Node.js 24.22.2+ (uses built-in `node:sqlite`) |
| Scheduler         | [croner](https://www.npmjs.com/package/croner) |
| Database          | SQLite via `node:sqlite`                       |
| Process isolation | `child_process.spawn`                          |
| HTTP API          | [Fastify](https://fastify.dev/)                |
| Logging           | [pino](https://getpino.io/)                    |
| Config validation | [Zod](https://zod.dev/)                        |

## Installation

```bash
npm install @karmaniverous/jeeves-runner
```

Requires Node.js 24.22.2+ (built-in `node:sqlite`; Node 24.16.0–24.18.0 left WAL files un-checkpointed, so every Jeeves component sets this floor).

## Quick Start

### 1. Create a config file

Generate a starter config:

```bash
npx jeeves-runner init
```

Or create `jeeves-runner/config.json` manually:

```json
{
  "port": 1937,
  "host": "0.0.0.0",
  "dbPath": "./data/runner.sqlite",
  "maxConcurrency": 4,
  "runRetentionDays": 30,
  "stateCleanupIntervalMs": 3600000,
  "reconcileIntervalMs": 60000,
  "shutdownGraceMs": 30000,
  "gatewayUrl": "http://127.0.0.1:18789",
  "gatewayApiKey": "your-api-key-or-use-OPENCLAW_GATEWAY_TOKEN-env",
  "notifications": {
    "slackTokenPath": "./credentials/slack-bot-token",
    "defaultOnFailure": "YOUR_SLACK_CHANNEL_ID",
    "defaultOnSuccess": null
  },
  "logging": {
    "level": "info",
    "file": "./data/runner.log"
  }
}
```

### 2. Start the runner

```bash
npx jeeves-runner start --config ./config.json
```

### 3. Add a job

Jobs are registered via the CLI or a seed script — there is no `schedule.json`.

```bash
npx jeeves-runner add-job \
  --id my-job \
  --name "My Job" \
  --schedule "*/5 * * * *" \
  --script /absolute/path/to/script.js \
  --config ./config.json
```

Or programmatically via `scripts/seed-jobs.ts`.

### 4. Check status

```bash
npx jeeves-runner status
npx jeeves-runner list-jobs --config ./config.json
```

## CLI Commands

Built with `createServiceCli(descriptor)` from core. Standard commands plus custom job management commands.

| Command | Description |
| --- | --- |
| `start` | Start the runner daemon (foreground) |
| `status` | Probe service health and version (queries `GET /status`) |
| `config [jsonpath]` | Query resolved config from running service |
| `config validate` | Validate a config file against the Zod schema |
| `config apply` | Apply a config patch to the running service |
| `init` | Generate default config file |
| `service install` | Install as a system service |
| `service uninstall` | Uninstall the system service |
| `service start/stop/restart` | Manage the system service |
| `service status` | Query system service state |
| `add-job` | Add a new job to the database |
| `list-jobs` | List all configured jobs |
| `trigger` | Manually trigger a job run (queries the HTTP API) |
| `sync-jobs` | Sync jobs from jeeves-scripts (`--scripts-dir`) or legacy JSON files into the database (`--dry-run` is read-only) |

`add-job`, `list-jobs` and `sync-jobs` open the database. They use `-c <path>` when given, otherwise `{configRoot}/jeeves-runner/config.json` (`configRoot` from `--config-root`, `JEEVES_CONFIG_ROOT`, `jeeves.config.json`, or `./config`), and exit 1 naming that path when there is no config there. Each prints the absolute `Config:` and `Database:` paths to stderr first. See the [CLI Reference](packages/service/guides/cli-reference.md).

## HTTP API

The runner exposes a REST API. Default bind address: `0.0.0.0` (all interfaces), default port: `1937`.

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/status` | Service status (`{ name, version, uptime, status, health }`) |
| `GET` | `/config` | Query resolved config (optional `?path=` JSONPath); secrets (`gatewayApiKey`) come back as `[REDACTED]` |
| `POST` | `/config/apply` | Apply a config patch (`{ patch, replace? }`); a patch that writes `[REDACTED]` back at a secret is refused (400 `JEEVES_CONFIG_REDACTED_WRITE`) |
| `GET` | `/jobs` | List all jobs with last run status |
| `GET` | `/jobs/:id` | Single job detail |
| `GET` | `/jobs/:id/runs` | Run history (paginated via `?limit=N`) |
| `POST` | `/jobs/:id/run` | Trigger manual run |
| `POST` | `/jobs` | Create a new job |
| `PATCH` | `/jobs/:id` | Partial update of an existing job |
| `DELETE` | `/jobs/:id` | Delete a job and its run history |
| `PATCH` | `/jobs/:id/enable` | Enable a job |
| `PATCH` | `/jobs/:id/disable` | Disable a job |
| `PUT` | `/jobs/:id/script` | Update job script content or path |
| `GET` | `/queues` | List all queues with items |
| `GET` | `/queues/:name/status` | Queue depth, claimed/failed counts |
| `GET` | `/queues/:name/peek` | Non-claiming read of pending items |
| `GET` | `/state` | List all state namespaces |
| `GET` | `/state/:namespace` | Read scalar state (optional `?path=` JSONPath) |
| `GET` | `/state/:namespace/:key` | Read collection items (`?limit=N`, `?order=asc` or `desc`, `?path=` JSONPath) |
| `GET` | `/openapi.json` | OpenAPI 3.1 document of the API (no auth) |

Every route comes from the runner's endpoint catalog (`RUNNER_CATALOG` in `@karmaniverous/jeeves-runner-core`), which validates requests and responses. Every error has Fastify's standard body, `{ statusCode, code?, error, message }`: a request that fails validation gets `400` with code `FST_ERR_VALIDATION`, and the runner's own errors carry `RUNNER_*` codes (`POST /jobs/:id/run` answers `404 RUNNER_JOB_NOT_FOUND`, `409 RUNNER_MAX_CONCURRENCY` or `500 RUNNER_TRIGGER_FAILED`; a duplicate job id `409 RUNNER_JOB_EXISTS`). An unexpected failure is a `500` with no `code`. Codes and the changes from 0.14.0-0 are in the [API reference](packages/service/guides/api-reference.md#errors). From TypeScript, call the API with [`@karmaniverous/jeeves-runner-sdk`](packages/sdk):

```typescript
import { createRunnerClient } from '@karmaniverous/jeeves-runner-sdk';

const runner = createRunnerClient({ baseUrl: 'http://127.0.0.1:1937' });
const { result } = await runner.triggerJob({ id: 'poll-email' });
```

### Example response

```json
// GET /jobs
{
  "jobs": [
    {
      "id": "email-poll",
      "name": "Poll Email",
      "schedule": "*/11 * * * *",
      "enabled": 1,
      "last_status": "ok",
      "last_run": "2026-02-24T10:30:00"
    }
  ]
}
```

## SQLite Schema

Six tables manage all runner state:

### `jobs` — Job Definitions

Each job has an ID, name, cron schedule, script path, and behavioral configuration.

| Column | Type | Description |
| --- | --- | --- |
| `id` | TEXT PK | Job identifier (e.g. `email-poll`) |
| `name` | TEXT | Human-readable name |
| `schedule` | TEXT | Cron expression |
| `script` | TEXT | Absolute path to script |
| `type` | TEXT | `script` or `session` (LLM dispatcher) |
| `enabled` | INTEGER | 1 = active, 0 = paused |
| `timeout_ms` | INTEGER | Kill after this duration (null = no limit) |
| `overlap_policy` | TEXT | `skip` (default) or `allow` |
| `on_failure` | TEXT | Slack channel ID for failure alerts |
| `on_success` | TEXT | Slack channel ID for success alerts |
| `output_channel` | TEXT | Slack channel ID for stdout relay |
| `source_type` | TEXT | `path` (file reference) or `inline` (script content) |
| `description` | TEXT | Human-readable description |
| `env` | TEXT | JSON `Record<string, string>` — per-job env vars (script-type only) |
| `args` | TEXT | JSON `string[]` — per-job arguments (script-type only) |

### `runs` — Run History

Every execution is recorded with status, timing, output capture, and optional token tracking.

| Column | Type | Description |
| --- | --- | --- |
| `id` | INTEGER PK | Auto-incrementing run ID |
| `job_id` | TEXT FK | References `jobs.id` |
| `status` | TEXT | `pending`, `running`, `ok`, `error`, `timeout`, `skipped` |
| `duration_ms` | INTEGER | Wall-clock execution time |
| `exit_code` | INTEGER | Process exit code |
| `tokens` | INTEGER | LLM token count (session jobs only) |
| `result_meta` | TEXT | JSON from `JR_RESULT:{json}` stdout lines |
| `stdout_tail` | TEXT | Last 100 lines of stdout |
| `stderr_tail` | TEXT | Last 100 lines of stderr |
| `trigger` | TEXT | `schedule` or `manual` |

Runs older than `runRetentionDays` are automatically pruned.

### `state` — Scalar State

General-purpose key-value store with optional TTL. Scripts use `getState`/`setState`/`deleteState` to track cursors, checkpoints, or any operational state.

| Column       | Type | Description                                |
| ------------ | ---- | ------------------------------------------ |
| `namespace`  | TEXT | Logical grouping (typically job ID)        |
| `key`        | TEXT | State key                                  |
| `value`      | TEXT | State value (string or JSON)               |
| `expires_at` | TEXT | Optional TTL (ISO timestamp, auto-cleaned) |

### `state_items` — Collection State

Collection-oriented state store for tracking sets of items (e.g., seen thread IDs, processed message IDs).

| Column      | Type | Description                         |
| ----------- | ---- | ----------------------------------- |
| `namespace` | TEXT | Logical grouping (typically job ID) |
| `key`       | TEXT | Collection key                      |
| `item_key`  | TEXT | Individual item identifier          |
| `value`     | TEXT | Item value (string or JSON)         |

### `queues` — Queue Metadata

Queue-level configuration including deduplication and retention policies.

| Column | Type | Description |
| --- | --- | --- |
| `id` | TEXT PK | Queue identifier |
| `name` | TEXT | Human-readable queue name |
| `description` | TEXT | Queue description |
| `dedup_expr` | TEXT | JSONPath expression for the dedup key |
| `dedup_scope` | TEXT | `pending` (pending/processing only) or `all` (includes done) |
| `max_attempts` | INTEGER | Maximum attempts, the first included (default 1: no retry) |
| `retention_days` | INTEGER | Days to keep done and failed items (default 7) |
| `created_at` | TEXT | Creation timestamp |

### `queue_items` — Work Queue Items

Priority-ordered work queues with claim semantics. SQLite's serialized writes prevent double-claims.

| Column         | Type       | Description                               |
| -------------- | ---------- | ----------------------------------------- |
| `id`           | INTEGER PK | Auto-incrementing item ID                 |
| `queue_id`     | TEXT FK    | References `queues.id`                    |
| `payload`      | TEXT       | JSON blob                                 |
| `status`       | TEXT       | `pending`, `processing`, `done`, `failed` |
| `priority`     | INTEGER    | Higher = more urgent                      |
| `attempts`     | INTEGER    | Delivery attempt count                    |
| `max_attempts` | INTEGER    | Maximum attempts, the first included      |

## Job Scripts

Jobs are plain Node.js scripts executed as child processes. The runner passes context via environment variables:

| Variable     | Description                        |
| ------------ | ---------------------------------- |
| `JR_DB_PATH` | Path to the runner SQLite database |
| `JR_JOB_ID`  | ID of the current job              |
| `JR_RUN_ID`  | ID of the current run              |

### Structured output

Scripts can emit structured results by writing a line to stdout:

```
JR_RESULT:{"tokens":1500,"meta":"processed 42 items"}
```

The runner parses this and stores the data in the `runs` table.

### Client library

Job scripts combine two packages: the runner exports `getRunnerClient()` (the SQLite state and queue API; reads `JR_DB_PATH`, which the executor sets) and the session dispatch helpers; the platform core, `@karmaniverous/jeeves`, exports `runScript()` and the general script utilities.

```typescript
import { runScript } from '@karmaniverous/jeeves';
import { getRunnerClient } from '@karmaniverous/jeeves-runner';

runScript('my-domain/my-script', () => {
  const client = getRunnerClient();
  try {
    client.setState('my-namespace', 'lastRun', new Date().toISOString());
    client.enqueue('my-queue', { url: 'https://example.com' });
  } finally {
    client.close();
  }
});
```

See the [Script Helper Utilities Guide](packages/service/guides/script-helpers.md) for both sets of helpers.

| Package | Exports | Purpose |
| --- | --- | --- |
| `@karmaniverous/jeeves-runner` | `getRunnerClient` | SQLite client factory (state + queue API) |
| `@karmaniverous/jeeves-runner` | `dispatchSession`, `runDispatcher` | OpenClaw Gateway LLM session dispatch |
| `@karmaniverous/jeeves` | `runScript` | Crash-handling entry point wrapper |
| `@karmaniverous/jeeves` | `readJson`, `writeJsonAtomic`, `appendJsonl`, `sleepMs`, `uuid`, ... | Filesystem, time, process, environment utilities |
| `@karmaniverous/jeeves` | `run`, `runWithRetry` | Synchronous command execution with retry |
| `@karmaniverous/jeeves` | `createGoogleAuth` | OAuth refresh + service account impersonation |

## Job Lifecycle

![Job Lifecycle](packages/service/assets/job-lifecycle.png)

### Overlap policies

| Policy  | Behavior                                 |
| ------- | ---------------------------------------- |
| `skip`  | Don't start if already running (default) |
| `allow` | Run concurrently                         |

### Concurrency

A global semaphore limits concurrent jobs (default: 4, configurable via `maxConcurrency`). A scheduled run that fires while the limit is reached is not executed: it is recorded as a `skipped` run (error `max_concurrency: ...`) and alerted to the job's `on_failure` channel, falling back to `notifications.defaultOnFailure`. It is not retried. Manual triggers at the limit return an error to the caller. A run that starts but whose execution throws (for example a session job with no gateway configured) is recorded as an `error` run with the thrown message and alerted like any other failed run.

### Notifications

Slack notifications are sent via direct HTTP POST to `chat.postMessage` (no SDK dependency):

- **Failure:** `⚠️ *Job Name* failed (12.3s): error message`
- **Success:** `✅ *Job Name* completed (3.4s)`

Notifications require a Slack bot token (file path in config). Each job can override the default notification channels. A message that can't be sent, or that Slack refuses, is not retried: the runner's log has the error, with Slack's reason.

## Maintenance

The runner automatically performs periodic maintenance:

- **Run pruning:** Deletes run records older than `runRetentionDays` (default: 30).
- **State cleanup:** Deletes expired state entries; a key with collection items only loses its value (runs every `stateCleanupIntervalMs`, default: 1 hour).
- **Job reconciliation:** Reconciles job schedules with the database (runs every `reconcileIntervalMs`, default: 60 seconds).

All tasks run on startup and at the configured interval.

## Programmatic Usage

```typescript
import { createRunner, runnerConfigSchema } from '@karmaniverous/jeeves-runner';

const config = runnerConfigSchema.parse({
  port: 1937,
  dbPath: './data/runner.sqlite',
});

const runner = createRunner(config);
await runner.start();

// Graceful shutdown
process.on('SIGTERM', () => runner.stop());
```

## Configuration Reference

Config file: `jeeves-runner/config.json` (legacy `jeeves-runner.config.json` is auto-migrated).

| Key | Type | Default | Description |
| --- | --- | --- | --- |
| `port` | number | `1937` | HTTP API port |
| `host` | string | `0.0.0.0` | Bind address for the HTTP server |
| `dbPath` | string | `./data/runner.sqlite` | SQLite database path. A relative path resolves against the working directory, not the config file's directory, so prefer an absolute path; the CLI prints the resolved path as `Database:` |
| `maxConcurrency` | number | `4` | Max concurrent jobs |
| `runRetentionDays` | number | `30` | Days to keep run history |
| `stateCleanupIntervalMs` | number | `3600000` | State cleanup interval (ms) |
| `reconcileIntervalMs` | number | `60000` | Job reconciliation interval (ms) |
| `shutdownGraceMs` | number | `30000` | Grace period for running jobs on shutdown |
| `runners` | Record | `{}` | Custom command runners keyed by file extension |
| `gatewayUrl` | string | `http://127.0.0.1:18789` | OpenClaw Gateway URL (for session jobs) |
| `gatewayApiKey` | string | — | Gateway API key (falls back to `OPENCLAW_GATEWAY_TOKEN` env var). Secret: the config API and `runner_config` return it redacted |
| `scriptsDir` | string | — | jeeves-scripts repo dir; `sync-jobs` reads `node <scriptsDir>/bin/jeeves-scripts.js list --json` |
| `jobsDir` | string | — | **Deprecated** (use `scriptsDir`). Directory of legacy job definition JSON files for `sync-jobs` |
| `notifications.slackTokenPath` | string | — | Path to Slack bot token file |
| `notifications.defaultOnFailure` | string \| null | `null` | Slack channel for failure alerts of jobs without their own `on_failure` (also used for runner startup and max-concurrency alerts) |
| `notifications.defaultOnSuccess` | string \| null | `null` | Slack channel for success notifications of jobs without their own `on_success` |
| `logging.level` | string | `info` | Log level (trace/debug/info/warn/error/fatal) |
| `logging.file` | string | — | Log file path (stdout if omitted) |

## OpenClaw Plugin

The `@karmaniverous/jeeves-runner-openclaw` package provides an OpenClaw plugin that exposes runner management tools to your agent. It is a standard OpenClaw plugin installed by `jeeves install` (or `openclaw plugins install`); it writes no workspace files, and its `configRoot` (plugin config or `JEEVES_CONFIG_ROOT`) is resolved lazily, so it installs cleanly before its config exists. See the [OpenClaw Integration Guide](packages/openclaw/guides/openclaw-integration.md) for setup and usage.

Every tool is built by jeeves `createPluginToolset` from the runner's endpoint catalog and is named `runner_<catalog entry in snake_case>` (`runner_list_jobs`, `runner_trigger_job`, ...). Five tools were renamed to that convention ([#134](https://github.com/karmaniverous/jeeves-runner/issues/134)), with no aliases for the old names: `runner_jobs` → `runner_list_jobs`, `runner_trigger` → `runner_trigger_job`, `runner_runs` → `runner_job_runs`, `runner_enable` → `runner_enable_job`, `runner_disable` → `runner_disable_job`. Update prompts, skills and job scripts that name the old ones.

## The Jeeves Platform

jeeves-runner is one component of a four-part platform:

| Component | Role | Status |
| --- | --- | --- |
| **jeeves-runner** | Execute: run processes, move data through the graph | This package |
| **[jeeves-watcher](https://github.com/karmaniverous/jeeves-watcher)** | Index: observe file-backed datastores, embed in Qdrant | Shipped |
| **jeeves-server** | Present: UI, API, file serving, search, dashboards | Shipped |
| **Jeeves skill** | Converse: configure, operate, and query via chat | Planned |

## Project Status

**Phase 1: Complete.** Job scheduling, status reporting, state management, and queue operations are fully functional. NSSM service deployed. OpenClaw plugin shipped.

### What's built

- ✅ SQLite schema (jobs, runs, state, state_items, queues, queue_items)
- ✅ Cron scheduler with overlap policies and concurrency limits
- ✅ Job executor with output capture, timeout enforcement, and `JR_RESULT` parsing
- ✅ Client library for state and queue operations from job scripts
- ✅ Slack notifications for job success/failure
- ✅ REST API (Fastify) for job management and monitoring
- ✅ CLI for daemon management and job operations
- ✅ Maintenance tasks (run pruning, state cleanup, job reconciliation)
- ✅ Zod-validated configuration
- ✅ Seed script for 27 existing n8n workflows
- ✅ NSSM service deployment
- ✅ OpenClaw plugin (`@karmaniverous/jeeves-runner-openclaw`) with 20 tools (4 standard + 16 runner tools), all built from the catalog by jeeves `createPluginToolset`
- ✅ Job management API (create, update, delete, script update, enable/disable)
- ✅ Queue and state inspection API (list queues, peek, query state/collections)
- ✅ Dual-format scheduling (cron + RRStack)
- ✅ Monorepo restructure complete
- ✅ Component SDK adoption (`createServiceCli`, `createPluginToolset`)
- ✅ Standard `/status`, `/config`, `/config/apply` endpoints
- ✅ Config path migration (`jeeves-runner.config.json` to `jeeves-runner/config.json`)
- ✅ Build-time version injection via `@rollup/plugin-replace`
- ✅ Client utility modules (`run-script`, `runner-client`, `fs-utils`, `shell`, `google-auth`, `spawn-worker`, `slack-workspace`)

### What's next

- [ ] jeeves-server dashboard page (`/runner`)
- [ ] Migrate jobs from n8n one by one
- [ ] Retire n8n

### Future phases

| Feature                             | Phase |
| ----------------------------------- | ----- |
| Graph topology (nodes/edges schema) | 2     |
| Credential/auth management          | 2     |
| REST API for graph mutations        | 2     |
| Container packaging                 | 3     |

## Development

```bash
npm install         # also installs the git hooks

npm run verify      # every check: format, lint, types, unused code, tests, builds, docs
npm run build       # Rollup (ESM + types + CLI) in every package
npm run test        # Vitest in every package
npm run docs        # TypeDoc site in docs/
```

The tooling and its configs come from [`@karmaniverous/repo-tools`](https://github.com/karmaniverous/repo-tools), and CI from [`karmaniverous/ci`](https://github.com/karmaniverous/ci).

## Releasing

Each package is released on its own with `npm run release` from its directory (see [Releasing](https://github.com/karmaniverous/repo-tools#releasing) for the one-time token setup), in dependency order: **core first** (`packages/core`), then `packages/sdk`, then `packages/service`, then `packages/openclaw`. The SDK, service and plugin depend on `@karmaniverous/jeeves-runner-core` by range, and the service also depends on `@karmaniverous/jeeves-runner-sdk` by range. Before any bump, the release runs `repo-tools check-siblings`, which stops it if one of those ranges is missing or does not admit the workspace version, or if a path or a tag stands in `dependencies` in its place. When core or the SDK gets a new version a range does not admit, raise the range and commit it, in the directory of each package that depends on it, before releasing that package:

```bash
npm run check-siblings                     # says which ranges don't admit a package's version
npm run check-siblings -- --fix --commit   # raises them, updates the lockfile and commits both
```

`--fix` waits up to about 10 minutes for npm to show the new version, so it can run right after the release. It doesn't push.

## License

BSD-3-Clause

---

Built for you with ❤️ on Bali! Find more great tools & templates on [my GitHub Profile](https://github.com/karmaniverous).

Need a team that builds like this? [John Galt Services](https://johngalt.id) gets it done fast, right, and for less than you'd expect.
