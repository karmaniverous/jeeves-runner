# Changelog

All notable changes to this project will be documented in this file.

## [0.10.0] - 2026-12-24

### 📚 Documentation

- Say what every public property means
- Correct comments and tables found in review
- Say exactly when a trigger answers 500, and list the real queues columns

### ⚙️ Chores

- Take the tooling and CI from repo-tools and karmaniverous/ci

### 📦 Dependencies

- *(deps)* Take jeeves 0.18.0
- *(deps)* Take repo-tools 0.4.1

## [0.9.0] - 2026-12-21

### 📦 Dependencies

- *(deps)* Update dependencies within peer constraints; jeeves 0.17.2

## [0.8.0] - 2026-12-14

### 📦 Dependencies

- *(deps)* Update dependencies within peer constraints; jeeves 0.17.0

### 💼 Other

- Update core

## [0.7.0] - 2026-12-08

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

### 🔨 Refactoring

- *(openclaw)* Descriptor in its own module; docs and CLI tests for the catalog tools (review passes)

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

## [0.6.0] - 2026-11-12

### 🚀 Features

- *(core)* RUNNER_CATALOG with wire schemas; deprecate RUNNER_ENDPOINTS and contracts (#127)
- *(core)* OpenAPI 3.1 document generated from RUNNER_CATALOG, with drift test (#127)
- *(service)* Serve every route from RUNNER_CATALOG with strict validation, GET /openapi.json (#127)
- *(sdk)* New @karmaniverous/jeeves-runner-sdk client built on the catalog (#127)
- *(openclaw)* Tool definitions from the catalog with the 0.12.0-0 parameter names (DD#91, #127)
- *(core)* RUNNER_ERROR_CODES and RUNNER_ERROR_STATUS, the code to status table (#136)

### 🐛 Bug Fixes

- Address review - REAL-valued row columns, typed JR_RESULT, more wire scenarios, OpenAPI rebuild on bump (#127)
- Address review of the error contract (#136)

### 📚 Documentation

- Catalog, OpenAPI, SDK and trigger behaviour across READMEs, guides and the skill (#127)

### ⚙️ Chores

- Require Node >=24.22.2 in every package, CI on Node 24 only (#132)
- *(release)* Check the dependents' core range before releasing (#124)
- Take @karmaniverous/jeeves 0.9.2 (exact) and fix stale script-helper docs (#127)
- Take @karmaniverous/jeeves 0.11.0 (exact) in every package (#136)

### 💼 Other

- Updated dependencies

## [0.5.0] - 2026-10-14

### 🐛 Bug Fixes

- *(release)* GitHub release notes and changelog use the new version tag
- No default launcher timeout, trigger status codes, release notes
- Address PR #121 review

### 📦 Dependencies

- *(deps)* Jeeves 0.7.0 and dependency updates

## [0.4.0] - 2026-10-13

### 🚀 Features

- Sync-jobs from jeeves-scripts list --json; shared manifest mapping in runner-core
- 10s default timeout for launcher jobs; review fixes
- DefaultOnFailure/defaultOnSuccess as per-job fallbacks; SOLID/DRY pass

### 🐛 Bug Fixes

- Pass the release tag to git-cliff so releases are not filed under [unreleased]
- Address Copilot review on #117

### 📚 Documentation

- Sync-jobs from jeeves-scripts, scriptsDir/jobsDir, maxConcurrency skips, launcher schedule-revert warnings

### ⚙️ Chores

- *(release)* Name GitHub releases <package>@<version>

## [0.3.0] - 2026-09-29

### 🚀 Features

- Move core and service to @karmaniverous/jeeves 0.6.0-4; drop v0.x TOOLS.md descriptor fields

### 🐛 Bug Fixes

- *(release)* Use --github.preRelease for release-it 21
- *(release)* Update root package-lock in after:bump hook

### ⚙️ Chores

- *(prettier)* Format docs/config files; ignore generated CHANGELOG.md

### 📦 Dependencies

- *(deps)* Ncu -u --peer across all packages (reject @karmaniverous/jeeves)
- *(deps)* Pin @karmaniverous/jeeves 0.6.0-6
- *(deps)* Runner-core ^0.2.2-0 for single core copy; engines node >=22.13 (#108, #110)
- *(deps)* Pin @karmaniverous/jeeves 0.6.0-7
- *(deps)* Pin @karmaniverous/jeeves 0.6.0-8
- *(deps)* Pin @karmaniverous/jeeves 0.6.0-9

### 💼 Other

- Updated jeeves

## [0.2.1] - 2026-07-15

### 🐛 Bug Fixes

- Complete 0.10.1 spec gaps (#93, #95, #97)

## [0.2.0] - 2026-07-15

### 🚀 Features

- Add state response types to contracts (#94) (#98) ([#98](https://github.com/karmaniverous/jeeves-runner/pull/98))

### 🐛 Bug Fixes

- SOLID/DRY review -- contract types, error handling, test utils (#94, #92)

### 📚 Documentation

- Sync guides, README, and plugin manifest with 0.10.1 changes

### 🧪 Testing

- Replace trivial tests, add cron-registry + sync-jobs coverage

## [0.1.6] - 2026-06-13

### 🚀 Features

- Add endpoint catalog, canonical schemas, and shared contracts to core

### 💼 Other

- [77][89] test: add coverage for jobEnv, jobArgs, output_channel; remove trivial test

New tests:
- executor: jobEnv vars arrive in child process env
- executor: jobArgs appear in child process argv
- job-routes: POST /jobs round-trips output_channel, env, args
- job-routes: PATCH /jobs/:id updates output_channel, env, args

Removed:
- endpoints: 'should have valid HTTP methods' (redundant with TypeScript satisfies constraint)

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>

## [0.1.5] - 2026-06-11

### 💼 Other

- Updated jeeves core

## [0.1.4] - 2026-05-31

### 🚀 Features

- Add jobsDir config field and sync-jobs command (#87)

## [0.1.3] - 2026-05-30

### 🐛 Bug Fixes

- Externalize @karmaniverous/jeeves across core and openclaw packages
- Bump @karmaniverous/jeeves to ^0.5.11 across all packages
- Use import.meta.url for package.json resolution and add subpath externals

## [0.1.2] - 2026-05-18

### 🚀 Features

- Config harmonization (gatewayUrl, gatewayApiKey, logging) #81

### 🐛 Bug Fixes

- Update stale error message and add combined migration test
- Address review — warn on tokenPath removal, consistent log key cleanup

## [0.1.1] - 2026-05-13

### 🚀 Features

- Create @karmaniverous/jeeves-runner-core package (#73)

### 🐛 Bug Fixes

- Resolve lint warnings in config schema files

### ⚙️ Chores

- Add README.md and CHANGELOG.md to core package
- Standardize all packages to rollup with TS config
