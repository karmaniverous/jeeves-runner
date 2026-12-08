---
title: OpenClaw Integration Guide
---

# OpenClaw Integration Guide

The `@karmaniverous/jeeves-runner-openclaw` plugin gives your OpenClaw agent access to jeeves-runner's job management, monitoring, and inspection capabilities.

## Installation

The plugin is a standard OpenClaw plugin. `jeeves install` / `jeeves update` (from `@karmaniverous/jeeves` 0.6+) install it and write its config. To install it by hand:

```bash
openclaw plugins install npm:@karmaniverous/jeeves-runner-openclaw@<version> --pin --accept-capabilities
```

There is no plugin-specific installer: the `npx @karmaniverous/jeeves-runner-openclaw install|uninstall` CLI was removed in favor of the OpenClaw CLI. Uninstall with `openclaw plugins uninstall jeeves-runner-openclaw`.

## Configuration

The plugin is configured via `plugins.entries` in `openclaw.json` (written by `jeeves install`):

```json
{
  "plugins": {
    "entries": {
      "jeeves-runner-openclaw": {
        "config": {
          "apiUrl": "http://127.0.0.1:1937",
          "configRoot": "J:/config"
        }
      }
    }
  }
}
```

| Key | Default | Description |
| --- | --- | --- |
| `apiUrl` | `http://127.0.0.1:1937` | Base URL of the jeeves-runner HTTP API (env fallback: `JEEVES_RUNNER_URL`) |
| `configRoot` | — | Jeeves platform config root (env fallback: `JEEVES_CONFIG_ROOT`) |

### configRoot is resolved lazily

`openclaw plugins install` activates the plugin before `jeeves install` writes its config, so registration never requires `configRoot`:

- Registration always succeeds. When `configRoot` is unset (neither plugin config nor `JEEVES_CONFIG_ROOT`), the plugin logs one warning.
- `configRoot` is resolved on first use; core is initialized then.
- The standard tools (`runner_status`, `runner_config`, `runner_config_apply`, `runner_service`) return a clear error naming both ways to set it until it resolves. The HTTP-only runner tools need just `apiUrl`.

## Platform Integration

The plugin writes no workspace files. Static platform content (the SOUL/AGENTS managed blocks) is rendered by `jeeves install`; live runner state is served by the tools (`runner_status`, `runner_list_jobs`, …). The consumer skill ships via the manifest's `skills` field.

## Available Tools

Every tool is built by jeeves `createPluginToolset` from the runner's endpoint catalog (`RUNNER_CATALOG`): its name is `runner_<catalog entry in snake_case>`, its description and parameters come from the entry, and job and queue path parameters are exposed as `jobId` and `queueName`. `runner_trigger_job` waits up to 30 minutes for the job to finish; every other tool waits 120 s (`runner_status` 5 s). Parameters with a default (such as `runner_create_job`'s `type`, `source_type`, `overlap_policy` and `enabled`) may be left out; the service applies the default.

**Renamed in 0.13.0 ([#134](https://github.com/karmaniverous/jeeves-runner/issues/134)), no aliases:** `runner_jobs` → `runner_list_jobs`, `runner_trigger` → `runner_trigger_job`, `runner_runs` → `runner_job_runs`, `runner_enable` → `runner_enable_job`, `runner_disable` → `runner_disable_job`.

The plugin registers 20 tools: 4 standard platform tools plus 16 runner tools across three tiers.

### Standard Platform Tools

#### `runner_status`

Get service status including version, uptime, and health metrics (`{ name, version, uptime, status, health }`).

**Parameters:** None

#### `runner_config`

Query resolved service configuration. Supports optional JSONPath filtering. Secrets (`gatewayApiKey`) come back as `[REDACTED]`, whole or through any JSONPath.

**Parameters:** None (or optional JSONPath)

#### `runner_config_apply`

Apply a configuration patch to the running service.

| Parameter | Type      | Required | Description                              |
| --------- | --------- | -------- | ---------------------------------------- |
| `config`  | `object`  | Yes      | Configuration fields to update           |
| `replace` | `boolean` | No       | Replace entire config instead of merging |

A patch that carries `[REDACTED]` at a secret path (a `runner_config` → edit → apply round trip) is refused with `JEEVES_CONFIG_REDACTED_WRITE`, and nothing is written. With `replace: true` the patch becomes the whole file, so leaving a secret out deletes it without an error: send its real value, or use a merge patch (which keeps a secret it leaves out).

#### `runner_service`

System service management (install, uninstall, start, stop, restart, status).

| Parameter | Type     | Required | Description               |
| --------- | -------- | -------- | ------------------------- |
| `action`  | `string` | Yes      | Service action to perform |

`install` registers the same command the service's own `jeeves-runner service install` does, with absolute paths so NSSM, systemd and launchd can run it: `<node> <global root>/@karmaniverous/jeeves-runner/dist/cli/jeeves-runner/index.js start --config {configRoot}/jeeves-runner/config.json`, where `<node>` is the Node running the gateway. The global root is found as jeeves finds it: `JEEVES_GLOBAL_ROOT` alone when set (a relative value is made absolute), otherwise the gateway Node's own global `node_modules`, then `npm root -g`. If none holds `@karmaniverous/jeeves-runner`, `install` fails naming the paths it tried and registers nothing: run `npm install -g @karmaniverous/jeeves-runner` (or set `JEEVES_GLOBAL_ROOT`), then retry.

**Paths with spaces.** jeeves' service managers pass paths to NSSM and systemd unquoted (launchd gets an argument list and is not affected). A Node, global root or config path with spaces (such as `C:\Program Files\nodejs`) gives a service that won't start; move Node, point `JEEVES_GLOBAL_ROOT` or the config somewhere without spaces. On Windows, NSSM's log files (`AppStdout`/`AppStderr`, `<home>\<service>.log`) are set in separate unquoted `nssm set` calls, so a home directory with a space makes `install` fail or leaves the log setting wrong; there, register the service by hand. This applies to every component's `install`, the service CLI's included, until jeeves quotes these paths.

### Monitoring Tools

#### `runner_list_jobs`

List all jobs with enabled state, schedule, last run status, and last run time.

**Parameters:** None

#### `runner_trigger_job`

Manually trigger a job. Blocks until the job completes.

| Parameter | Type     | Required | Description           |
| --------- | -------- | -------- | --------------------- |
| `jobId`   | `string` | Yes      | The job ID to trigger |

#### `runner_job_runs`

Get recent run history for a job.

| Parameter | Type     | Required | Description                         |
| --------- | -------- | -------- | ----------------------------------- |
| `jobId`   | `string` | Yes      | The job ID                          |
| `limit`   | `number` | No       | Maximum runs to return (default 50) |

#### `runner_job_detail`

Get full configuration for a single job.

| Parameter | Type     | Required | Description |
| --------- | -------- | -------- | ----------- |
| `jobId`   | `string` | Yes      | The job ID  |

#### `runner_enable_job`

Enable a disabled job. Takes effect immediately.

| Parameter | Type     | Required | Description          |
| --------- | -------- | -------- | -------------------- |
| `jobId`   | `string` | Yes      | The job ID to enable |

#### `runner_disable_job`

Disable a job. It will not run until re-enabled.

| Parameter | Type     | Required | Description           |
| --------- | -------- | -------- | --------------------- |
| `jobId`   | `string` | Yes      | The job ID to disable |

### Management Tools

#### `runner_create_job`

Create a new runner job.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | `string` | Yes | Unique job identifier |
| `name` | `string` | Yes | Human-readable name |
| `schedule` | `string` | Yes | Cron expression or RRStack JSON |
| `script` | `string` | Yes | Script path or inline content |
| `source_type` | `string` | No | `"path"` (default) or `"inline"` |
| `type` | `string` | No | `"script"` (default) or `"session"` |
| `timeout_seconds` | `number` | No | Kill after N seconds |
| `overlap_policy` | `string` | No | `"skip"` (default) or `"allow"` |
| `enabled` | `boolean` | No | Default: true |
| `description` | `string` | No | Job description |
| `on_failure` | `string` | No | Slack channel ID for failure alerts |
| `on_success` | `string` | No | Slack channel ID for success alerts |
| `output_channel` | `string` | No | Slack channel ID for stdout relay |
| `env` | `object` | No | `Record<string, string>` env vars spread into spawn env alongside `JR_*` vars. Script-type only. |
| `args` | `string[]` | No | Arguments appended after the script path in spawn. Script-type only. |

**Example:**

```json
{
  "id": "poll-email",
  "name": "Poll Email",
  "schedule": "*/11 * * * *",
  "script": "/path/to/scripts/poll-email.js",
  "on_failure": "C0123456789"
}
```

#### `runner_update_job`

Update an existing job. Only supplied fields are changed.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `jobId` | `string` | Yes | The job to update |
| _(others)_ |  | No | Any field from `runner_create_job` except `id` |

**Example:** Change schedule and timeout:

```json
{
  "jobId": "poll-email",
  "schedule": "*/5 * * * *",
  "timeout_seconds": 120
}
```

#### `runner_delete_job`

Delete a job and all its run history. **Irreversible.**

| Parameter | Type     | Required | Description       |
| --------- | -------- | -------- | ----------------- |
| `jobId`   | `string` | Yes      | The job to delete |

#### `runner_update_script`

Update a job's script content or path without changing other fields.

| Parameter     | Type     | Required | Description                       |
| ------------- | -------- | -------- | --------------------------------- |
| `jobId`       | `string` | Yes      | The job to update                 |
| `script`      | `string` | Yes      | New script path or inline content |
| `source_type` | `string` | No       | `"path"` or `"inline"`            |

### Inspection Tools

#### `runner_list_queues`

List all queues that have items.

**Parameters:** None

#### `runner_queue_status`

Get queue depth, claimed count, failed count, and oldest item age.

| Parameter   | Type     | Required | Description |
| ----------- | -------- | -------- | ----------- |
| `queueName` | `string` | Yes      | Queue name  |

#### `runner_queue_peek`

Non-claiming read of pending queue items.

| Parameter   | Type     | Required | Description            |
| ----------- | -------- | -------- | ---------------------- |
| `queueName` | `string` | Yes      | Queue name             |
| `limit`     | `number` | No       | Max items (default 10) |

#### `runner_list_namespaces`

List all state namespaces.

**Parameters:** None

#### `runner_query_state`

Read all scalar state for a namespace with optional JSONPath filtering.

| Parameter   | Type     | Required | Description         |
| ----------- | -------- | -------- | ------------------- |
| `namespace` | `string` | Yes      | State namespace     |
| `path`      | `string` | No       | JSONPath expression |

#### `runner_query_collection`

Read collection items for a state key within a namespace.

| Parameter   | Type     | Required | Description     |
| ----------- | -------- | -------- | --------------- |
| `namespace` | `string` | Yes      | State namespace |
| `key`       | `string` | Yes      | Collection key  |

## Skill

The plugin includes a consumer skill that teaches the agent how to operate the runner: checking status, investigating failures, triggering jobs, managing job lifecycle, and inspecting queues and state. The skill is automatically loaded when the plugin is installed.
