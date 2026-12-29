---
name: jeeves-runner
description: >
  jeeves-runner jobs: scheduling (cron/RRStack), run status, manual triggers, failing scripts, job config, queues and state, SQLite DB, HTTP API.
---

# Jeeves Runner — Operational Guide

_Operational knowledge for any installation running jeeves-runner._

## Architecture

jeeves-runner is a Node.js job execution engine that schedules and runs process scripts via cron or RRStack expressions, tracks state in SQLite, and exposes an HTTP API. It typically runs as a system service.

| Component | Detail |
| --- | --- |
| Package | `@karmaniverous/jeeves-runner` (globally installed) |
| Core dependency | `@karmaniverous/jeeves` v0.5.1+ |
| Default Port | `RUNNER_PORT` (1937) via core constant |
| Database | `runner.sqlite` (node:sqlite DatabaseSync) |
| Default Host | Resolved via `getBindAddress('runner')` (component → core → env → `0.0.0.0`) |
| Config | `{configRoot}/jeeves-runner/config.json` with `dbPath`, `port`, `host`, `runners`, `notifications` |
| Scripts | `{configRoot}/jeeves-core/scripts/` (hoisted to core in v0.5.1) |
| Shared config | `jeeves.config.json` at workspace root provides cross-cutting defaults (`configRoot`, `workspace`) |

## Plugin Installation

`jeeves install` / `jeeves update` install the plugin and write its config. By hand:

```
openclaw plugins install npm:@karmaniverous/jeeves-runner-openclaw@<version> --pin --accept-capabilities
```

**Important:** If `tools.allow` is an explicit allowlist, add `"jeeves-runner-openclaw"` to it so the agent can use the plugin's tools.

`configRoot` comes from plugin config or `JEEVES_CONFIG_ROOT`. Until it is set, only `runner_service` with `action: "install"` (which writes the service's config path) returns a "configRoot not configured" error; every other tool, including `runner_status`, `runner_config`, and `runner_config_apply`, calls the service HTTP API and works without it.

To remove: `openclaw plugins uninstall jeeves-runner-openclaw`.

## Quick Start (Existing Deployment)

If the runner service is already running and healthy:

1. Call `runner_status` to verify the service is up and check job counts
2. Call `runner_list_jobs` to see all registered jobs and their last run status
3. Use `runner_trigger_job` to manually fire a job, `runner_job_runs` for history

## Bootstrap (First-Time Setup)

When the plugin loads and the runner service is NOT yet set up, drive the entire setup proactively. The user should be able to install the plugin with nothing else in place and the bootstrap process gets them to a working system.

**The agent drives this process.** Don't hand the user CLI commands and wait. Check each prerequisite, explain what's needed, execute what you can, and prompt the user only for decisions that require human judgment.

### Step 1: Check Node.js

Verify Node.js is installed and version ≥ 24.22.2 (required for `node:sqlite`):

```bash
node --version
```

If missing or too old, guide the user to install Node.js 24.22.2+ from https://nodejs.org or via their package manager. Node.js 24.22.2 is the minimum for every Jeeves component: jeeves-runner uses the built-in `node:sqlite` (`DatabaseSync`), and Node 24.16.0–24.18.0 shipped a SQLite that left WAL files un-checkpointed.

### Step 2: Install jeeves-runner

Install the runner package globally:

```bash
npm install -g @karmaniverous/jeeves-runner
```

Verify:

```bash
jeeves-runner --version
```

### Step 3: Plan the Deployment

Ask the user these questions to build the config:

1. **Where should the database live?** (default: `./data/runner.sqlite`, resolved against the working directory of whatever process opens it, not the config file's directory; always set an absolute `dbPath`)
   - Suggest a stable, backed-up location (e.g., `/var/lib/jeeves-runner/runner.sqlite` on Linux, `C:\ProgramData\jeeves-runner\runner.sqlite` on Windows)
2. **What port for the API?** (default: 1937)
3. **Do you want Slack notifications for job failures?**
   - If yes: need a Slack bot token file path and a default channel ID
4. **Is OpenClaw running on this machine?**
   - If yes: the runner can dispatch LLM sessions via the OpenClaw gateway (default: `http://127.0.0.1:18789`)
   - Need the gateway token file path
5. **Where will process scripts live?** (recommend a dedicated directory, e.g., `~/scripts` or `C:\scripts`)

### Step 4: Create Config File

Generate the config file based on user answers. Example minimal config:

```json
{
  "port": 1937,
  "dbPath": "/var/lib/jeeves-runner/runner.sqlite",
  "maxConcurrency": 4,
  "runRetentionDays": 30,
  "log": {
    "level": "info",
    "file": "/var/log/jeeves-runner/runner.log"
  }
}
```

Full config with notifications and gateway:

```json
{
  "port": 1937,
  "dbPath": "/var/lib/jeeves-runner/runner.sqlite",
  "maxConcurrency": 4,
  "runRetentionDays": 30,
  "log": {
    "level": "info",
    "file": "/var/log/jeeves-runner/runner.log"
  },
  "notifications": {
    "slackTokenPath": "/path/to/slack-bot-token.txt",
    "defaultOnFailure": "C0123456789"
  },
  "gateway": {
    "url": "http://127.0.0.1:18789",
    "tokenPath": "/path/to/gateway-token.txt"
  }
}
```

Write the config to the standard location (`jeeves-runner/config.json` inside the platform config dir):

- **Linux:** `~/.config/jeeves-runner/config.json` or `/etc/jeeves-runner/config.json`
- **Windows:** alongside the data directory, e.g. `C:\ProgramData\jeeves-runner\config.json`
- **macOS:** `~/.config/jeeves-runner/config.json`

Use `jeeves-runner init` to generate a starter config at the default location.

Create the database directory and log directory:

```bash
# Linux
sudo mkdir -p /var/lib/jeeves-runner /var/log/jeeves-runner
sudo chown $USER:$USER /var/lib/jeeves-runner /var/log/jeeves-runner

# Windows (PowerShell)
New-Item -ItemType Directory -Force -Path C:\ProgramData\jeeves-runner
```

### Step 5: Test Start (Foreground)

Start the runner in the foreground first to verify everything works:

```bash
jeeves-runner start -c /path/to/config.json
```

In another terminal, verify:

```bash
curl http://127.0.0.1:1937/status
# Expected: { "name": "runner", "version": "...", "uptime": <seconds>, "status": "ok", "health": { "totalJobs": ..., ... } }
```

Stop it with Ctrl+C after confirming it starts cleanly.

### Step 6: Register as a Service

**The runner should run as a persistent service, not a foreground process.**

**Linux (systemd):**

```bash
sudo tee /etc/systemd/system/jeeves-runner.service > /dev/null <<EOF
[Unit]
Description=Jeeves Runner - Job Execution Engine
After=network.target

[Service]
Type=simple
ExecStart=$(which jeeves-runner) start -c /path/to/config.json
WorkingDirectory=/var/lib/jeeves-runner
Restart=always
User=$USER

[Install]
WantedBy=multi-user.target
EOF
sudo systemctl daemon-reload
sudo systemctl enable --now jeeves-runner
```

**Windows (NSSM):**

```powershell
# Install NSSM if not present: https://nssm.cc/download
nssm install jeeves-runner "C:\Program Files\nodejs\node.exe" "C:\Users\<user>\AppData\Roaming\npm\node_modules\@karmaniverous\jeeves-runner\dist\cli\jeeves-runner\index.js" start -c "C:\path\to\config.json"
nssm set jeeves-runner AppDirectory "C:\ProgramData\jeeves-runner"
nssm set jeeves-runner DisplayName "Jeeves Runner"
nssm set jeeves-runner Description "Job execution engine with SQLite state"

# Set NODE_PATH so global modules resolve
nssm set jeeves-runner AppEnvironmentExtra "NODE_PATH=C:\Users\<user>\AppData\Roaming\npm\node_modules"

nssm start jeeves-runner
```

**macOS (launchd):**

```bash
cat > ~/Library/LaunchAgents/com.jeeves.runner.plist <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>com.jeeves.runner</string>
  <key>ProgramArguments</key>
  <array>
    <string>$(which jeeves-runner)</string>
    <string>start</string>
    <string>-c</string>
    <string>/path/to/config.json</string>
  </array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
</dict>
</plist>
EOF
launchctl load ~/Library/LaunchAgents/com.jeeves.runner.plist
```

Verify the service started:

```bash
curl http://127.0.0.1:1937/status
```

Or use `runner_status` if the plugin tools are available.

### Step 7: Add Initial Jobs

Use `runner_create_job` to create jobs via the plugin, or the CLI:

```bash
jeeves-runner add-job \
  -i my-first-job \
  -n "My First Job" \
  -s "*/5 * * * *" \
  --script /path/to/script.js \
  -c /path/to/config.json
```

**Job parameters:**

| Parameter | Required | Default | Description |
| --- | --- | --- | --- |
| `id` | Yes | — | Unique job identifier (kebab-case recommended) |
| `name` | Yes | — | Human-readable name |
| `schedule` | Yes | — | Cron expression or RRStack JSON |
| `script` | Yes | — | Absolute path to script, or inline script content |
| `source_type` | No | `path` | `path` (file reference) or `inline` (script content in DB) |
| `type` | No | `script` | `script` or `session` |
| `timeout_seconds` | No | — | Kill the job after this many seconds |
| `overlap_policy` | No | `skip` | `skip` (don't start if already running) or `allow` |
| `on_failure` | No | `notifications.defaultOnFailure` | Slack channel ID for failure alerts |
| `on_success` | No | `notifications.defaultOnSuccess` | Slack channel ID for success alerts |
| `output_channel` | No | — | Slack channel ID for stdout relay |
| `description` | No | — | Human-readable job description |
| `env` | No | — | `Record<string, string>` — environment variables spread into spawn env alongside `JR_*` vars (script-type jobs only) |
| `args` | No | — | `string[]` — arguments appended after the script path in the spawn call (script-type jobs only) |

After adding the job, trigger it manually to verify:

```bash
jeeves-runner trigger -i my-first-job -c /path/to/config.json
```

Or use `runner_trigger_job` with `jobId: "my-first-job"`.

### Step 8: Integrate with jeeves-watcher (Optional)

If jeeves-watcher is also deployed, the runner's process scripts and their outputs can be indexed for semantic search.

**Add runner data directories to the watcher config's watch paths:**

- Script output directories (wherever your scripts write domain data)
- Log files (if you want runner logs searchable)

**The runner and watcher are complementary:** the runner executes data pipeline jobs; the watcher indexes the outputs for retrieval. Together they form a collect → process → index pipeline.

### On Subsequent Sessions

On sessions after bootstrap is complete:

1. Call `runner_status` silently to check health
2. If the service is down, report it immediately
3. If there are failed registrations or recent errors, proactively surface them

---

## HTTP API

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/status` | Service status (`{ name, version, uptime, status, health: { totalJobs, running, failedRegistrations, okLastHour, errorsLastHour } }`) |
| `GET` | `/config` | Query resolved config (optional `?path=` JSONPath) |
| `POST` | `/config/apply` | Apply a config patch (`{ patch, replace? }`) |
| `GET` | `/jobs` | List all jobs with last run status |
| `GET` | `/jobs/:id` | Single job detail |
| `GET` | `/jobs/:id/runs` | Run history (`?limit=N`, default 50) |
| `POST` | `/jobs/:id/run` | Trigger manual run (synchronous) |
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
| `GET` | `/state/:namespace/:key` | Read collection items (`?limit=N` default 100, `?order=asc` or `desc`, `?path=` JSONPath) |
| `GET` | `/openapi.json` | OpenAPI 3.1 document of every route above (no auth) |

Every route is declared in the runner's endpoint catalog (`RUNNER_CATALOG` in `@karmaniverous/jeeves-runner-core`), which validates requests and responses. A request that fails validation (missing or malformed body field, a `limit` that is not a positive integer, an `order` other than `asc`/`desc`) gets `400` with code `FST_ERR_VALIDATION`.

**Errors.** Every non-2xx body is `{ statusCode, code?, error, message }`; branch on `code`, never on `message`. A failing tool's text is `Error: HTTP <status>: <that body>`, so it shows both. The runner's codes:

| `code` | Status | Meaning |
| --- | --- | --- |
| `RUNNER_INVALID_SCHEDULE` | 400 | create/update with a schedule that is not valid cron or RRStack; the message says why |
| `RUNNER_INVALID_JSONPATH` | 400 | a state query `path` that is not valid JSONPath |
| `RUNNER_INVALID_QUEUE_PAYLOAD` | 400 | a pending queue item's stored payload is not JSON |
| `RUNNER_JOB_NOT_FOUND` | 404 | no job with that id |
| `RUNNER_JOB_EXISTS` | 409 | `runner_create_job` with an id that already exists: update it instead |
| `RUNNER_MAX_CONCURRENCY` | 409 | trigger refused at `maxConcurrency` (not recorded as a run); retry later |
| `RUNNER_TRIGGER_FAILED` | 500 | trigger failed otherwise; the message is fixed, so read `runner_job_runs` for the run's own error (a started run is recorded as `error` and alerted to its failure channel), or the runner log |

A `500` with **no** `code` is an unexpected failure (cause in the runner log). jeeves' `JEEVES_CONFIG_*` codes come from `runner_config` / `runner_config_apply`.

TypeScript code should call the API through `@karmaniverous/jeeves-runner-sdk` (`createRunnerClient({ baseUrl })`): typed methods named after the catalog entries, input validated before sending, every failure a `RunnerError` carrying the body's `code` and `message` and the HTTP status. The CLI's `trigger` uses it; the plugin's tools are built by jeeves `createPluginToolset` from the same catalog.

## Tools

The plugin registers 20 tools, all built from the runner's endpoint catalog: 4 standard platform tools plus 16 runner tools across three tiers.

### Standard Platform Tools

#### `runner_status`

Service status check. Returns `{ name, version, uptime, status, health }` where health includes total jobs, running count, failed registrations, ok/error counts for last hour.

#### `runner_config`

Query resolved service configuration. Supports optional JSONPath filtering. Secrets (`gatewayApiKey`) come back as `[REDACTED]`, whole or through any JSONPath.

#### `runner_config_apply`

Apply a configuration patch (`config`) to the running service. Supports merge or full replace (`replace: true`). Never send `[REDACTED]` back at a secret: the apply is refused (`JEEVES_CONFIG_REDACTED_WRITE`) and nothing is written. With a merge patch, leave the secret out (the stored value stays). With `replace: true` the patch becomes the whole file, so a secret left out is deleted without an error (`gatewayApiKey` is optional): send its real value, or use a merge patch instead.

#### `runner_service`

System service management (install, uninstall, start, stop, restart, status). `install` needs `@karmaniverous/jeeves-runner` installed globally for the gateway's Node (found through `JEEVES_GLOBAL_ROOT` alone when set, else that Node's global `node_modules`, then `npm root -g`) and registers `<node> <its CLI> start --config {configRoot}/jeeves-runner/config.json`; when the service isn't found it fails naming the paths it tried and registers nothing. Paths with spaces (e.g. `C:\Program Files\nodejs`) are passed to NSSM and systemd unquoted and won't start; see the plugin guide.

### Monitoring Tools

#### `runner_list_jobs`

List all jobs with enabled state, schedule, last run status, and last run time.

#### `runner_trigger_job`

Manually trigger a job by ID. Blocks until the job completes and returns the run result (status, duration, exit code). The tool waits up to 30 minutes; a longer job keeps running to its own timeout. Failures come back as `Error: HTTP 404: ...` (unknown job), `Error: HTTP 409: ...` (runner at `maxConcurrency`; try later) or `Error: HTTP 500: ...`.

- `jobId` (string, required)

#### `runner_job_runs`

Get recent run history for a job.

- `jobId` (string, required)
- `limit` (positive integer, optional) — Max results, default 50

#### `runner_job_detail`

Get full configuration for a single job.

- `jobId` (string, required)

#### `runner_enable_job`

Enable a disabled job. Takes effect immediately (PATCH method).

- `jobId` (string, required)

#### `runner_disable_job`

Disable a job. Takes effect immediately (PATCH method).

- `jobId` (string, required)

### Management Tools

#### `runner_create_job`

Create a new runner job. Requires `id`, `name`, `schedule`, and `script`.

- `id` (string, required) — Unique job identifier
- `name` (string, required) — Human-readable name
- `schedule` (string, required) — Cron expression or RRStack JSON
- `script` (string, required) — Script path or inline content
- `source_type` (string, optional) — `"path"` or `"inline"` (default: `"path"`)
- `type` (string, optional) — `"script"` or `"session"` (default: `"script"`)
- `timeout_seconds` (number, optional) — Kill after N seconds
- `overlap_policy` (string, optional) — `"skip"` or `"allow"`
- `enabled` (boolean, optional) — Default: true
- `description` (string, optional)
- `on_failure`, `on_success` (string, optional) — Slack channel IDs
- `output_channel` (string, optional) — Slack channel ID for stdout relay
- `env` (object, optional) — `Record<string, string>` environment variables spread into the script's spawn env alongside `JR_*` vars. Script-type jobs only; ignored for session jobs.
- `args` (array of strings, optional) — Arguments appended after the script path in the spawn call. Script-type jobs only; ignored for session jobs.

#### `runner_update_job`

Update an existing job. Only supplied fields are changed (PATCH with partial body); omitted fields, including `enabled`, stay unchanged.

**Launcher jobs (registered from jeeves-scripts by `sync-jobs`): schedule changes made here don't last.** The next `sync-jobs` applies the manifest schedule and reports the revert. Change a launcher job's schedule in the instance config (`{configRoot}/jeeves-scripts/config.json`; `jeeves-scripts.json` is only a pointer to it) with the jeeves-scripts CLI: `jeeves-scripts config set jobs.<id>.schedule '<json>'` (a dry run), the same with `--live`, then `jeeves-runner sync-jobs -c <runner config> --scripts-dir <jeeves-scripts instance> --dry-run` to review and the same without `--dry-run` to apply. Leave out `--scripts-dir` only if the runner config sets `scriptsDir`; always name the runner config (see _Registering Jobs from jeeves-scripts_ below). Never hand-edit a launcher job's `script` or `args`.

- `jobId` (string, required) — The job to update
- All fields from `runner_create_job` except `id` are accepted as optional updates

#### `runner_delete_job`

Delete a job and all its run history. **Irreversible.**

- `jobId` (string, required)

#### `runner_update_script`

Update a job's script content or path without changing other job fields.

- `jobId` (string, required)
- `script` (string, required) — New script path or inline content
- `source_type` (string, optional) — `"path"` or `"inline"`

### Queue & State Inspection

#### `runner_list_queues`

List all queues that have items. No parameters.

#### `runner_queue_status`

Get queue depth, claimed count, failed count, and oldest item age.

- `queueName` (string, required)

#### `runner_queue_peek`

Non-claiming read of pending queue items (does not consume them).

- `queueName` (string, required)
- `limit` (positive integer, optional) — Max items, default 10

#### `runner_list_namespaces`

List all state namespaces. No parameters.

#### `runner_query_state`

Read all scalar state for a namespace. Supports optional JSONPath filtering.

- `namespace` (string, required)
- `path` (string, optional) — JSONPath expression to filter results

#### `runner_query_collection`

Read collection items for a state key within a namespace.

- `namespace` (string, required)
- `key` (string, required)
- `limit` (positive integer, optional) - Max items, default 100
- `order` (`asc` or `desc`, optional) - Sort by last update, default `desc`
- `path` (string, optional) - JSONPath over the result

## RRStack Scheduling

Jobs support two schedule formats:

**Cron expressions** (traditional): `*/5 * * * *`, `0 23 * * *`

**RRStack JSON** (recurring rule stacks): For complex schedules that cron cannot express, such as "every 2nd Tuesday" or "last Friday of the month". Pass a JSON object string as the schedule:

```json
{ "freq": "weekly", "interval": 2, "byDay": ["TU"] }
```

The runner auto-detects the format. RRStack schedules display as `*(rrstack)*` in job listings; cron schedules display in backtick-wrapped format.

See [`@karmaniverous/rrstack`](https://www.npmjs.com/package/@karmaniverous/rrstack) for the full RRStack specification.

## SQLite Direct Access

For queries beyond the API surface:

```javascript
const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('/path/to/runner.sqlite');

// List all jobs with enabled state
db.prepare('SELECT id, name, enabled, script FROM jobs ORDER BY name').all();

// Find recent failures
db.prepare(
  `SELECT job_id, error, started_at FROM runs 
  WHERE status = 'error' ORDER BY started_at DESC LIMIT 10`,
).all();

// Update a job's script path
db.prepare('UPDATE jobs SET script = ? WHERE id = ?').run(
  '/path/to/new-script.js',
  'job-id',
);
```

**Important:** The scheduler re-reads job rows from the DB on each cron fire. DB changes to script paths, enabled state, timeout, etc. take effect without restarting the service.

## Tables

- **jobs** — Job definitions (id, name, schedule, script, source_type, type, enabled, timeout_ms, overlap_policy, description, on_failure, on_success, output_channel, env, args)
- **runs** — Run history (job_id, status, started_at, duration_ms, exit_code, tokens, error, stdout_tail, stderr_tail, trigger)
- **state** — Key-value state store with namespaces and optional expiry
- **state_items** — Collection state (namespace, key, item_key, value)
- **queues** — Queue definitions (name, dedup_expr, dedup_scope, max_attempts, retention_days)
- **queue_items** — Queue items with claim semantics (queue_name, payload, status, attempts, claimed_at, done_at, error)

## Job Types

- **script** — Spawns `node <script>` (or `powershell -File` for .ps1, `cmd /c` for .cmd). Captures stdout/stderr.
- **session** — Same spawn mechanism, but the script internally calls a worker to create an LLM session for synthesis/reasoning tasks.

## Troubleshooting

### Job failing with module not found

Check the `script` column in the `jobs` table. If pointing to a stale path, update it with `runner_update_script` or directly in SQLite.

### All jobs failing after service restart

Check that job script paths in the database are still valid. Use `runner_list_jobs` to list all jobs and `runner_job_detail` to inspect individual script paths. Update stale paths with `runner_update_script`.

### Notifications not sending

Check the runner config's `notifications.slackTokenPath`. Verify the token file exists and is valid. Then look in the runner's log for `Failure notification failed` or `Success notification failed`: the error gives Slack's reason, such as `channel_not_found` or `not_in_channel`.

### Service won't start (NSSM on Windows)

Common causes:

- `AppDirectory` points to a deleted path — update via `nssm set jeeves-runner AppDirectory <valid-path>`
- `NODE_PATH` not set — global modules won't resolve. Set via `AppEnvironmentExtra`
- Config file path wrong — verify the `-c` argument in the NSSM Application arguments

### High error rate

Use `runner_job_runs` on failing jobs to see error messages. Common patterns:

- Script path changed → use `runner_update_script` to fix
- External API rate limited → add backoff/retry in the script
- File permissions → check the service user has access to script paths and output directories

## Service Management

```bash
# Linux (systemd)
sudo systemctl status jeeves-runner
sudo systemctl restart jeeves-runner
journalctl -u jeeves-runner -f    # Follow logs

# Windows (NSSM)
nssm status jeeves-runner
nssm restart jeeves-runner
Get-Content <log-path> -Tail 20   # Recent logs
```

## Job Design Principles

**Scripts over LLM for mechanical work.** Don't call an LLM to replace a 20-line Node script. Use scripts for data fetching, parsing, transformation. Reserve LLM sessions for synthesis, reasoning, and natural language generation.

**Session dispatcher pattern:** When a job needs LLM reasoning, the process script does mechanical prep (gather data, build context), then calls a worker to create a focused LLM session. The LLM does only the reasoning step, not the data wrangling.

**Idempotency.** Process scripts should be safe to re-run. Use state keys, content hashes, or database state to avoid duplicating work.

## Script Authoring

For script authoring patterns (repo setup, TypeScript execution, script structure, quality gates), see the [jeeves-scripts README](https://github.com/karmaniverous/jeeves-scripts/blob/main/README.md).

### Registering Jobs from jeeves-scripts

Script projects are jeeves-scripts instances (start one with `npx @karmaniverous/jeeves-scripts-core init`). The runner registers their jobs from the instance itself:

```bash
jeeves-runner sync-jobs -c J:/config/jeeves-runner/config.json --scripts-dir J:/jeeves-scripts --dry-run   # review
jeeves-runner sync-jobs -c J:/config/jeeves-runner/config.json --scripts-dir J:/jeeves-scripts             # apply
```

**Always name the runner config: pass `-c <path>` (or `--config-root <dir>`, or set `JEEVES_CONFIG_ROOT`).** Without `-c`, `add-job`, `list-jobs` and `sync-jobs` look for `{configRoot}/jeeves-runner/config.json` (configRoot from `--config-root`, then `JEEVES_CONFIG_ROOT`, then `core.configRoot` in the workspace's `jeeves.config.json`, then `./config`) and refuse with exit 1, naming the path they tried, if there is no file there. Each prints the absolute `Config:` and `Database:` paths it uses to stderr first: check them. A relative `dbPath` in the config still resolves against the current directory, so run from the directory the service runs in, or use an absolute `dbPath`. `--dry-run` opens the database read-only: it never creates or migrates one, and exits 1 if the database is missing or needs migrations.

Or set `scriptsDir` in the runner config and run `sync-jobs` with no source flag. `sync-jobs` runs `jeeves-scripts list --json` and registers each runnable with a manifest (`script` = the launcher, `args` = `["run", <id>, ...]`). It never changes `enabled` on existing jobs unless `--reset-enabled` (drift is reported), always applies the manifest schedule, prints each job's `prerequisite` when adding it, and disables jobs no longer listed only with `--prune`. Use `--dry-run` to check for drift. The launcher cold-starts in about 7 s, so leave timeouts room for it. A script job whose manifest has no `timeout_seconds` gets no timeout, as in jeeves-scripts itself (a `session` job falls back to the 5-minute session default); set `timeout_seconds` to bound a job.

The legacy `jobsDir` / `--jobs-dir` JSON source still works but is deprecated. The `init-scripts` command has been removed.

### Custom Runners via `runners` Config

The `runners` config map specifies custom command runners keyed by file extension, for scripts that are not plain Node:

```json
{
  "runners": {
    "py": "python"
  }
}
```

When a job's script path ends in a mapped extension, the runner uses that command instead of the default `node` executor. The command string is split on whitespace; the first token is the executable, the rest are prefix args before the script path. jeeves-scripts jobs run through plain `node` and need no runner entry.

### Script Structure

Every script uses the `runScript()` wrapper from core for lifecycle management:

```typescript
import { runScript } from '@karmaniverous/jeeves';
import { getRunnerClient } from '@karmaniverous/jeeves-runner';

runScript('my-domain/my-script', () => {
  const client = getRunnerClient();
  try {
    // Use state API
    client.setState('my-namespace', 'lastRun', new Date().toISOString());

    // Use queue API
    client.enqueue('my-queue', { url: 'https://example.com' });
  } finally {
    client.close();
  }
});
```

- `runScript()` handles error reporting and exit codes (imported from `@karmaniverous/jeeves`, not the runner package).
- `getRunnerClient()` returns a synchronous SQLite client on the runner database (`JR_DB_PATH`, set by the executor) for state and queue operations (imported from `@karmaniverous/jeeves-runner`, not core). To call the HTTP API instead, use `@karmaniverous/jeeves-runner-sdk`.
- State and queue APIs are available for cross-job coordination.
- Script utilities (`runScript`, `fsUtils`, `shell`, `googleAuth`, `slackWorkspace`) are hoisted to `@karmaniverous/jeeves` core — import them from there.

### Repo Layout

Scripts live at `{configRoot}/jeeves-core/scripts/` (hoisted to core in v0.5.1):

```
src/
  lib/           # Shared utilities across all scripts
  {domain}/      # Scripts grouped by domain (e.g., github/, slack/, data/)
    some-job.ts  # Individual script file
```

### Quality Gates

Scripts should pass these quality gates before deployment:

- **typecheck** — `tsc --noEmit`
- **lint** — `eslint .`
- **test** — `vitest run`
- **knip** — unused export detection

### Job Registration

Register jobs via the `runner_create_job` tool or CLI. Required fields: `id`, `name`, `schedule`, `script`.

```bash
# Via CLI
jeeves-runner add-job -i my-job -n "My Job" -s "*/5 * * * *" --script /path/to/script.ts -c config.json

# Via API tool
runner_create_job id="my-job" name="My Job" schedule="*/5 * * * *" script="/path/to/script.ts"
```

#### Dispatcher pattern (`type='script'`)

For jobs that need both mechanical data prep and LLM reasoning. The script gathers data, builds context, then calls `dispatchSession()` to spawn an LLM session for the reasoning step:

```bash
runner_create_job id="daily-digest" name="Daily Digest" schedule="0 8 * * *" script="/path/to/digest.ts" type="script"
```

#### Direct session pattern (`type='session'`)

For pure LLM tasks where the prompt is either raw text or a `.md`/`.txt` file. No script execution — the runner spawns a Gateway session directly:

```bash
# Prompt text inline
runner_create_job id="morning-brief" name="Morning Brief" schedule="0 7 * * *" script="Summarize today's priorities from the queue and write the summary to /path/to/morning-brief.md." type="session"

# Prompt from file
runner_create_job id="weekly-review" name="Weekly Review" schedule="0 9 * * MON" script="/path/to/weekly-review.md" type="session"
```

The session's final reply is not passed on to the main session or to anyone else. The prompt must name a file to write the result to. The session has no `message` tool, so it can't post to Slack: when the result should be posted, use a script job that calls `dispatchSession()` and posts the result itself.

## Engineering Standards for Process Scripts

- **Node.js preferred** (cross-platform). PowerShell only for Windows-specific system management.
- **Fail loudly.** Scripts should exit non-zero on failure with a clear error message. Don't swallow errors.
- **Structured output.** When a script produces summary output, write JSON for machine consumption. Human-readable summaries go to stdout.
- **No hardcoded secrets.** Read credentials from config files or environment variables, never inline.

## Error Handling

If the runner is unreachable:

- Inform the user that job management is temporarily unavailable
- Fall back to SQLite direct access if the database path is known
- Do not retry silently in a loop

If tools are unavailable (plugin not loaded in this session):

- The runner API is still accessible via direct HTTP calls
- Use `exec` to call the endpoints listed in the HTTP API section
- Default: `http://127.0.0.1:1937`

**CLI Fallbacks:**

- `jeeves-runner status` — check if the service is running (probes GET /status)
- `jeeves-runner list-jobs -c <config>` — list registered jobs (without `-c`: `{configRoot}/jeeves-runner/config.json`, or exit 1 naming that path)
- `jeeves-runner trigger -i <job-id>` — trigger a job (uses `getServiceUrl('runner')` for dynamic URL resolution; supports `--config-root` and `--workspace`, falling back to `JEEVES_CONFIG_ROOT`/`JEEVES_WORKSPACE` and `jeeves.config.json`; needs no runner config file)
- `jeeves-runner config validate -c <config>` — validate config file
- `jeeves-runner config apply -f <patch.json>` — apply config patch
- `jeeves-runner service start|stop|restart|status` — manage system service
- `jeeves-runner sync-jobs -c <config> --scripts-dir <dir> [--dry-run] [--reset-enabled] [--prune]` — register jobs from a jeeves-scripts instance (`--dry-run` is read-only and never creates or migrates the database)
