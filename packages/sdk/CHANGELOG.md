# Changelog

All notable changes to this project will be documented in this file.

## [0.4.0] - 2026-12-24

### ⚙️ Chores

- Take the tooling and CI from repo-tools and karmaniverous/ci
- Take repo-tools 0.3.0 and require core and the SDK in releases

### 📦 Dependencies

- *(deps)* Take jeeves 0.18.0
- *(deps)* Take repo-tools 0.4.1

### 💼 Other

- Updated core

## [0.3.0] - 2026-12-21

### 📦 Dependencies

- *(deps)* Update dependencies within peer constraints; jeeves 0.17.2

### 💼 Other

- Updated core

## [0.2.0] - 2026-12-14

### 📦 Dependencies

- *(deps)* Update dependencies within peer constraints; jeeves 0.17.0

### 💼 Other

- Updated core

## [0.1.1] - 2026-12-08

### 🚀 Features

- *(openclaw)* [**breaking**] Build every runner tool with jeeves createPluginToolset; catalog tool names (#134)

five plugin tools are renamed to the catalog convention
(`runner_<catalog entry in snake_case>`, jeeves Decision 125), with no
aliases for the old names: runner_jobs -> runner_list_jobs,
runner_trigger -> runner_trigger_job, runner_runs -> runner_job_runs,
runner_enable -> runner_enable_job, runner_disable -> runner_disable_job.

- Depend on @karmaniverous/jeeves ^0.15.0 in all four packages.
- The plugin's 16 runner tools come from createPluginToolset's `tools`
  selection over RUNNER_CATALOG (runnerToolset.ts), replacing the
  hand-built tools over the SDK (toolHelpers, runnerTools,
  managementTools, inspectionTools). jobId/queueName stay as input
  aliases; runner_trigger_job keeps its 30-minute timeout through the
  new per-tool timeoutMs; defaulted fields (runner_create_job's type,
  source_type, overlap_policy, enabled) are optional through jeeves
  0.15.0, so the toolParameters() workaround is gone.
- TRIGGER_TIMEOUT_MS moves to runner-core; the SDK re-exports it. The
  plugin no longer depends on the SDK or zod, and its release hook
  checks only the core range.
- The 0.12.0-0 tool baseline still holds: same descriptions, parameters,
  requests and result texts, with the renames as the one new delta.
  New tests: the toolset's names and order, timeouts, aliases, defaulted
  fields left to the service, lazy apiUrl, and the manifest's
  contracts.tools matching what register() builds.
- Skill, README, integration guide, API reference and manifest use the
  new names.



### 🐛 Bug Fixes

- Redact secrets from the config API; jeeves ^0.14.0 and dependency updates

### 📚 Documentation

- Docs, test: answer the independent review of PR 146

- Skill: the launcher schedule change ends with `sync-jobs -c <runner
  config> --dry-run`, then apply (finding 1).
- core README lists RUNNER_SECRET_PATHS and TRIGGER_TIMEOUT_MS (2).
- Skill and plugin guide: runner_config returns secrets redacted, and
  runner_config_apply refuses the marker written back; the guide names
  the apply parameter `config`, as the tool takes it (10, 11). "Custom
  Monitoring Tools" headings become "Monitoring Tools" (7).
- Redaction: a GET, edit, `replace: true` round trip is refused and
  leaves the file unchanged (9; fails with the apply handler's `redact`
  removed).
- Test hygiene: baseline comments no longer credit the SDK (3); each old
  name asserted absent (4); a title no longer claims an order it does not
  check (5); named rows for the toolset's table tests (6); a
  version-neutral pin comment (8).

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01SoSEtZbPLauD3wmZ9S9eW4

### 💼 Other

- Update core

## [0.1.0] - 2026-11-12

### 🚀 Features

- *(sdk)* New @karmaniverous/jeeves-runner-sdk client built on the catalog (#127)
- *(sdk)* RunnerError carries the error body's code and message; re-export the RUNNER_* codes (#136)

### 🐛 Bug Fixes

- Address review - REAL-valued row columns, typed JR_RESULT, more wire scenarios, OpenAPI rebuild on bump (#127)
- Address review of the error contract (#136)

### 🧪 Testing

- Close coverage gaps; share the error-body wording via errorBodyText (#127)

### ⚙️ Chores

- Take @karmaniverous/jeeves 0.11.0 (exact) in every package (#136)

### 💼 Other

- Updated dependencies
- Updated core
- Updated core
