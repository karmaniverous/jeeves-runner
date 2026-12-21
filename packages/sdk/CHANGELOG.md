# Changelog

All notable changes to this project will be documented in this file.

## [0.3.0] - 2026-12-21

### 💼 Other

- Updated core
## [0.2.0] - 2026-12-14

### 💼 Other

- Updated core

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-sdk v0.2.0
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



### 💼 Other

- [JEEVES-0] fix: redact secrets from the config API; jeeves ^0.14.0 and dependency updates

- Depend on @karmaniverous/jeeves ^0.14.0 (caret on a minor) in all four
  packages, not an exact pin; the SDK packaging test asserts the caret
  form (#145).
- GET /config (whole or by JSONPath) and POST /config/apply return
  gatewayApiKey as [REDACTED], and an apply that writes the marker back
  is refused (400 JEEVES_CONFIG_REDACTED_WRITE), using jeeves' redact
  option on the config handlers. Secret paths are RUNNER_SECRET_PATHS in
  core (#140). Operators who ran runner_config or GET /config before this
  release should rotate the gateway token.
- The service CLI's standard commands take RUNNER_CATALOG
  (createServiceCli(descriptor, { catalog })).
- Skill: launcher schedule changes go through jeeves-scripts config set,
  not jeeves-scripts.json (#143).
- ncu --peer patch/minor updates (TypeScript 7 held: typedoc and
  typescript-eslint peer typescript <6.1); a test tuple typed for
  typescript-eslint's new no-unsafe-class-instance-assignment rule.
- core gets the tsdoc.json the other packages have, so linting from its
  directory is warning-free.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01SoSEtZbPLauD3wmZ9S9eW4
- Update core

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

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-sdk v0.1.1
## [0.1.0] - 2026-11-12

### 💼 Other

- Updated core

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-sdk v0.1.0
## [0.1.0-1] - 2026-11-12

### 💼 Other

- Updated core

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-sdk v0.1.0-1
## [0.1.0-0] - 2026-11-12

### 🚀 Features

- *(sdk)* New @karmaniverous/jeeves-runner-sdk client built on the catalog (#127)
- *(sdk)* RunnerError carries the error body's code and message; re-export the RUNNER_* codes (#136)

### 🐛 Bug Fixes

- Address review - REAL-valued row columns, typed JR_RESULT, more wire scenarios, OpenAPI rebuild on bump (#127)
- Address review of the error contract (#136)

### 💼 Other

- Updated dependencies

### 🧪 Testing

- Close coverage gaps; share the error-body wording via errorBodyText (#127)

### ⚙️ Miscellaneous Tasks

- Take @karmaniverous/jeeves 0.11.0 (exact) in every package (#136)
- Release @karmaniverous/jeeves-runner-sdk v0.1.0-0
