# Changelog

All notable changes to this project will be documented in this file.

## [0.18.1] - 2026-12-26

### 🐛 Bug Fixes

- *(service)* Run session jobs without waking the main session
- *(service)* Record a session job's failed session as a failed run
- *(service)* End a session job at once when its session is interrupted

### 📚 Documentation

- *(service)* Say how a session job's run is recorded
- *(service)* Name every way a session job's run can end
- *(service)* Correct why an interrupted session counts as ended
- *(service)* Drop a wrong OpenClaw version from a comment

### 🧪 Testing

- Remove tests that repeat a declaration or a finished migration
- Drop what the removed recordings left behind

### 📦 Dependencies

- *(deps)* Take repo-tools 0.4.2

## [0.18.0] - 2026-12-24

### 🐛 Bug Fixes

- *(service)* Expire state values when their ttl passes
- *(service)* Read the database's own UTC times as UTC
- *(service)* Clear an expired value whose key has collection items
- *(service)* Clear only expired values whose key has items

### 📚 Documentation

- Say what every public property means
- Correct comments and tables found in review
- Say what cleanup does with an expired key that has items
- *(service)* Say which keys wait for the next cleanup

### 🧪 Testing

- *(service)* Don't wait for the disk in test databases
- *(service)* Leave the test limits to repo-tools
- *(service)* Give the gateway and session tests room under load
- *(service)* Don't wait for the disk in any test database

### ⚙️ Chores

- Take the tooling and CI from repo-tools and karmaniverous/ci
- Take repo-tools 0.3.0 and require core and the SDK in releases

### 📦 Dependencies

- *(deps)* Take jeeves 0.18.0
- *(deps)* Take repo-tools 0.4.1
- *(deps)* Take @karmaniverous/jeeves-runner-core 0.10.0, @karmaniverous/jeeves-runner-sdk 0.4.0

## [0.17.0] - 2026-12-21

### 📦 Dependencies

- *(deps)* Update dependencies within peer constraints; jeeves 0.17.2

### 💼 Other

- Updated core
- Updated sdk

## [0.16.0] - 2026-12-14

### 📦 Dependencies

- *(deps)* Update dependencies within peer constraints; jeeves 0.17.0

### 💼 Other

- Updated core
- Updated sdk

## [0.15.0] - 2026-12-08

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

### 🧪 Testing

- *(service)* Assertions in the redaction tests' bodies (vitest/expect-expect)

### 💼 Other

- Update core
- Updated sdk

## [0.14.0] - 2026-11-12

### 🚀 Features

- *(core)* RUNNER_CATALOG with wire schemas; deprecate RUNNER_ENDPOINTS and contracts (#127)
- *(service)* Serve every route from RUNNER_CATALOG with strict validation, GET /openapi.json (#127)
- *(sdk)* New @karmaniverous/jeeves-runner-sdk client built on the catalog (#127)
- *(service)* CLI trigger on the SDK with an encoded id and a 30-minute timeout (#127)
- *(service)* [**breaking**] Fastify's standard error body with RUNNER_* codes (#136)

Every error body is now Fastify's standard body. Branch on `code`. What HTTP clients see:

| Case | 0.14.0-0 | 0.14.0-1 |
| --- | --- | --- |
| Unknown job id (detail, update, delete, enable, disable, script) | `404 { error: 'Job not found' }` | `404 RUNNER_JOB_NOT_FOUND`, `Job not found: <id>` |
| Trigger, unknown job | `404 { error: 'Job not found: <id>' }` | `404 RUNNER_JOB_NOT_FOUND` |
| Trigger at maxConcurrency | `409 { error: 'Max concurrency reached' }` | `409 RUNNER_MAX_CONCURRENCY` |
| Trigger, any other failure | `500 { error: '<the error text>' }` | `500 RUNNER_TRIGGER_FAILED`, fixed message |
| Invalid schedule | `400 { error: '<message>' }` | `400 RUNNER_INVALID_SCHEDULE`, same message |
| Duplicate job id | `500 ERR_SQLITE_ERROR` | `409 RUNNER_JOB_EXISTS` |
| Non-JSON queue payload | `500`, parser text | `400 RUNNER_INVALID_QUEUE_PAYLOAD` |
| Invalid state JSONPath | `500`, parser text | `400 RUNNER_INVALID_JSONPATH` |
| Invalid config JSONPath | `400 { error }` | `400 JEEVES_CONFIG_QUERY_INVALID` |
| Invalid config patch | `400 { error, issues }` | `400 JEEVES_CONFIG_INVALID` |
| Malformed request | `400 { error }`, a 500, or silently read | `400 FST_ERR_VALIDATION` |
| Any other unexpected error | `500`, its own message and code | `500`, generic message, no code |
| CLI trigger failure line | `Trigger failed (HTTP <s>): <body>` | `Trigger failed (HTTP <s>): <message>` |



### 🐛 Bug Fixes

- Open dequeue and applyPlan transactions with BEGIN IMMEDIATE (#126)
- *(gateway)* Parse /tools/invoke results by their real shape with Zod (#125)
- *(cli)* Find the standard runner config or refuse, print config and DB paths; read-only sync-jobs --dry-run (#122, #123)
- *(queue)* Parse dequeued payloads before COMMIT; same-thread queue-ops tests
- Address review - REAL-valued row columns, typed JR_RESULT, more wire scenarios, OpenAPI rebuild on bump (#127)
- Address review of the error contract (#136)
- *(service)* Alert on_failure when a run's execution throws (#137)

### 🔨 Refactoring

- *(db)* Share the busy_timeout pragma; dry-run tests on a path with space, # and % (#123)

### 📚 Documentation

- CLI config resolution, path header and read-only dry run (#122, #123)
- Warn that a relative dbPath resolves against the working directory (#122)
- Catalog, OpenAPI, SDK and trigger behaviour across READMEs, guides and the skill (#127)

### 🧪 Testing

- *(cli)* Cover default stderr/stdout routing and the sync-jobs action exit (#122)
- Record the 0.14.0-0 wire baseline for every route and outcome (#127)
- *(openclaw)* Record the 0.12.0-0 tool baseline (#127)
- Close coverage gaps; share the error-body wording via errorBodyText (#127)

### ⚙️ Chores

- Require Node >=24.22.2 in every package, CI on Node 24 only (#132)
- *(release)* Check the dependents' core range before releasing (#124)
- Take @karmaniverous/jeeves 0.9.2 (exact) and fix stale script-helper docs (#127)
- Take @karmaniverous/jeeves 0.11.0 (exact) in every package (#136)

### 💼 Other

- Updated core
- Updated dependencies
- Updated core
- Updated sdk
- Updated core
- Updated sdk

## [0.13.0] - 2026-10-14

### 🐛 Bug Fixes

- *(release)* GitHub release notes and changelog use the new version tag
- No default launcher timeout, trigger status codes, release notes
- Address PR #121 review

### 📦 Dependencies

- *(deps)* Jeeves 0.7.0 and dependency updates

### 💼 Other

- Updated core

## [0.12.0] - 2026-10-13

### 🚀 Features

- Sync-jobs from jeeves-scripts list --json; shared manifest mapping in runner-core
- [**breaking**] Remove init-scripts command

jeeves-runner init-scripts is removed (no stub). New script
projects use npx @karmaniverous/jeeves-scripts-core init.


- 10s default timeout for launcher jobs; review fixes
- DefaultOnFailure/defaultOnSuccess as per-job fallbacks; SOLID/DRY pass

### 🐛 Bug Fixes

- Compare path scripts after normalisation so equivalent launcher paths are not rewritten (DD#70)
- Pass the release tag to git-cliff so releases are not filed under [unreleased]
- Record and alert scheduled runs skipped at maxConcurrency (no retry)
- Address Copilot review on #117

### 📚 Documentation

- Sync-jobs from jeeves-scripts, scriptsDir/jobsDir, maxConcurrency skips, launcher schedule-revert warnings

### ⚙️ Chores

- *(release)* Name GitHub releases <package>@<version>

### 💼 Other

- Updated core

## [0.11.0] - 2026-09-29

### 🚀 Features

- Move core and service to @karmaniverous/jeeves 0.6.0-4; drop v0.x TOOLS.md descriptor fields

### 🐛 Bug Fixes

- *(release)* Use --github.preRelease for release-it 21
- *(service)* Write config apply to the --config file, not relative to cwd (#109)
- Tests and typecheck read source, not dist
- *(release)* Update root package-lock in after:bump hook

### 🔨 Refactoring

- *(service)* Drop node:sqlite shim in favour of @types/node (#111)

### 🎨 Styling

- Apply prettier 3.9 formatting to service sources

### ⚙️ Chores

- *(knip)* Remove unused zod dependency from packages/service
- *(prettier)* Format docs/config files; ignore generated CHANGELOG.md
- Remove stan support

### 📦 Dependencies

- *(deps)* Ncu -u --peer across all packages (reject @karmaniverous/jeeves)
- *(deps)* Pin @karmaniverous/jeeves 0.6.0-6
- *(deps)* Runner-core ^0.2.2-0 for single core copy; engines node >=22.13 (#108, #110)
- *(deps)* Pin @karmaniverous/jeeves 0.6.0-7
- *(deps)* Pin @karmaniverous/jeeves 0.6.0-8
- *(deps)* Pin @karmaniverous/jeeves 0.6.0-9

### 💼 Other

- Updated core
- Updated core
- Updated jeeves
- Updated core

## [0.10.1] - 2026-07-15

### 🐛 Bug Fixes

- Complete 0.10.1 spec gaps (#93, #95, #97)

### 💼 Other

- Updated core

## [0.10.0] - 2026-07-15

### 🚀 Features

- Flat RRStack defense, env precedence fix, 0.10.0 tests (#92, #95) (#99) ([#99](https://github.com/karmaniverous/jeeves-runner/pull/99))

### 🐛 Bug Fixes

- SOLID/DRY review -- contract types, error handling, test utils (#94, #92)
- Prevent reconcile retry loop for never-firing schedules

### 📚 Documentation

- Sync guides, README, and plugin manifest with 0.10.1 changes

### 🧪 Testing

- Replace trivial tests, add cron-registry + sync-jobs coverage

### 💼 Other

- Updated core

## [0.9.17] - 2026-06-13

### 🚀 Features

- Wire catalog derivation end-to-end

### 🐛 Bug Fixes

- [89] fix: guard JSON.parse for job env/args with try/catch

Malformed JSON in the env or args DB columns would crash the scheduler.
Wrap parsing in try/catch with a warn-level log. Job proceeds without
the malformed env/args rather than failing to start.

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>

### 💼 Other

- [77][89] feat: adopt core schemas, add per-job env/args, migration 006, resolve DD#44/DD#45

Service adoption of core endpoint catalog and canonical schemas:
- schemas/job.ts, run.ts, queue.ts: re-export from @karmaniverous/jeeves-runner-core
- job-routes.ts: import createJobSchema/updateJobSchema/updateScriptSchema from core
- job-routes.ts: add output_channel, env, args to POST and PATCH (resolves DD#44)
- Remove 'retry' from runTriggerSchema (DD#46)

Per-job arguments (#89):
- Migration 006: add env TEXT and args TEXT columns to jobs
- executor.ts: add jobEnv/jobArgs to ExecutionOptions, thread into spawn
- scheduler.ts: parse env/args JSON from job row, pass to executor (script jobs only)
- sync-jobs.ts: add env/args to JobDefinition and UPSERT
- cron-registry.ts: add env/args/output_channel to JobRow type

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>
- [77][89] test: add coverage for jobEnv, jobArgs, output_channel; remove trivial test

New tests:
- executor: jobEnv vars arrive in child process env
- executor: jobArgs appear in child process argv
- job-routes: POST /jobs round-trips output_channel, env, args
- job-routes: PATCH /jobs/:id updates output_channel, env, args

Removed:
- endpoints: 'should have valid HTTP methods' (redundant with TypeScript satisfies constraint)

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>
- Updated core

## [0.9.16] - 2026-06-11

### 💼 Other

- Updated deps

## [0.9.15] - 2026-05-31

### 🚀 Features

- Add jobsDir config field and sync-jobs command (#87)

### 🐛 Bug Fixes

- Use UPSERT, guard inline scripts, validate field types (review feedback)

### 💼 Other

- Updated core

## [0.9.14] - 2026-05-30

### 🐛 Bug Fixes

- Bump @karmaniverous/jeeves to ^0.5.11 across all packages

### 💼 Other

- Updated core

## [0.9.13] - 2026-05-29

### ⚙️ Chores

- Update dependencies

## [0.9.12] - 2026-05-18

### 🚀 Features

- Config harmonization (gatewayUrl, gatewayApiKey, logging) #81

### 🐛 Bug Fixes

- Update stale error message and add combined migration test

### 💼 Other

- Updated dependency

## [0.9.11] - 2026-05-16

### 🐛 Bug Fixes

- Pin jeeves-runner-core dependency to ^0.1.1

## [0.9.10] - 2026-05-16

### 🐛 Bug Fixes

- Resolve dispatcher issues and update skill docs (#50, #64, #70, #78)
- Cache trimmed stdout, keep String() for lint compliance (review feedback)

## [0.9.9] - 2026-05-13

### 🚀 Features

- Create @karmaniverous/jeeves-runner-core package (#73)

### 🐛 Bug Fixes

- Resolve lint warnings in config schema files

### ⚙️ Chores

- Add npm publish safety net (.npmignore + gitignore *.local)
- Move changelog generation to after:bump hook
- Migrate changelog from auto-changelog to git-cliff (#75)
- Bump @karmaniverous/jeeves to ^0.5.10
- Apply minor/patch dependency updates via ncu
- Standardize all packages to rollup with TS config

## [0.9.8] - 2026-05-03

### 💼 Other

- Updated jeeves-core

## [0.9.7] - 2026-04-22

### 💼 Other

- Updated jeeves core

## [0.9.6] - 2026-04-15

### 💼 Other

- Updated jeeves-core

## [0.9.5] - 2026-04-08

No changes to this package.

## [0.9.4] - 2026-04-05

### 💼 Other

- Unhoisted jeeves

## [0.9.3] - 2026-04-05

### 💼 Other

- Hoisted jeeves
- Removed knip from packages

## [0.9.2] - 2026-04-05

### 🐛 Bug Fixes

- Resolve runner version at runtime instead of build time
- Remove redundant replace plugin from runner rollup config
- Consume core importMetaUrl in plugin CLI, bump @karmaniverous/jeeves to ^0.5.4

## [0.9.1] - 2026-04-05

### ⚙️ Chores

- Update dependencies, bump @karmaniverous/jeeves to ^0.5.3

## [0.9.0] - 2026-04-03

### 🚀 Features

- Bump @karmaniverous/jeeves to ^0.5.1
- Bump @karmaniverous/jeeves to ^0.5.1

### 🐛 Bug Fixes

- Resolve all build/docs warnings

### 🔨 Refactoring

- Remove hoisted script utilities from runner
- Adopt core v0.5.1 APIs across runner and plugin
- Extract shared scheduler test helpers and deduplicate constants
- Adopt core v0.5.1 APIs across runner and plugin
- Extract shared scheduler test helpers and deduplicate constants

### 📚 Documentation

- Update skill, guides, and tests for v0.9.0 core adoption
- Update skill, guides, and tests for v0.9.0 core adoption

### 🧪 Testing

- Close coverage gaps for v0.9.0 core adoption
- Close coverage gaps for v0.9.0 core adoption

## [0.8.3] - 2026-03-31

### ⚙️ Chores

- *(core)* Integrate 0.4.6 init fix

## [0.8.2] - 2026-03-30

### 🐛 Bug Fixes

- *(core)* Integrate descriptor run callback

## [0.8.1] - 2026-03-30

### 🐛 Bug Fixes

- *(service)* Correct startCommand path doubling in descriptor

## [0.8.0] - 2026-03-30

### 🚀 Features

- *(service)* Implement v0.8.0 Phase 1 foundation tasks\n\nP1.1: Config path migration - migrateConfig() function with auto-migration\n      from legacy flat config to nested directory layout (#42)\nP1.2: Bind address - replace hardcoded 127.0.0.1 default with\n      DEFAULT_BIND_ADDRESS from @karmaniverous/jeeves (#42)\nP1.3: Version reporting fix - inject version at build time via\n      @rollup/plugin-replace instead of runtime package.json reads (#39, #26)\nP1.4: Session executor validation - added comprehensive tests verifying\n      type='session' flows correctly through cron-registry -> scheduler ->\n      session-executor for both manual triggers and scheduled fires (#43)\nP1.5: RRStack reconciliation fix - track next fire times in cron-registry\n      and re-register jobs whose fire time is in the past during\n      reconciliation, preventing stale timers after failed re-arms (#44)\nP1.6: Script utilities hoist - copied and genericized fs-utils, shell,\n      run-script, runner-client, google-auth, spawn-worker, and\n      slack-workspace from jeeves-runner-scripts into client/ (#49)\n\nAlso fixes pre-existing TSDoc lint warnings in executor.ts.
- Implement v0.8.0 Phase 2 — descriptor + independent plugin work
- Implement v0.8.0 Phase 3 — factory consumers
- *(service)* Add init-scripts CLI command

### 🐛 Bug Fixes

- *(service)* Resolve TSDoc warnings in google-auth
- Require Node >=22 (node:sqlite), skip Node 20 in CI

### 🔨 Refactoring

- *(service)* Remove redundant version prop from route/server deps
- *(service)* DRY — extract shared pino options builder and CLI withDb helper
- Address Gemini PR review feedback

### 📚 Documentation

- Full documentation audit for v0.8.0 Component SDK adoption
- Add script helpers guide, update index.md patterns, README helpers table

### 🧪 Testing

- Audit branch coverage — remove trivial tests, add missing tests

### ⚙️ Chores

- Bump @karmaniverous/jeeves to ^0.4.3 in service and openclaw packages
- Update all dependencies including @karmaniverous/jeeves ^0.4.4 (Zod v4)

## [0.7.4] - 2026-03-29

### 🚀 Features

- *(service)* Replace tsRunner with configurable runners map keyed by extension

### 🐛 Bug Fixes

- *(service)* Add require condition to exports map for CJS compatibility

## [0.7.3] - 2026-03-29

### 🚀 Features

- *(service)* Add configurable tsRunner for TypeScript scripts

### 🧪 Testing

- Skip .cmd and .ps1 executor tests on non-Windows platforms

## [0.7.2] - 2026-03-25

No changes to this package.

## [0.7.1] - 2026-03-23

### ⚙️ Chores

- Bump rrstack to 0.17.1 (fixes minutely nextEvent hang)

## [0.7.0] - 2026-03-22

### ⚙️ Chores

- Update core dependency to v0.3.0 and migrate /health to /status (#36, #37)

## [0.6.0] - 2026-03-22

### 🚀 Features

- *(service)* Phase 1 — scheduling foundation with RRStack support
- *(service)* Phase 2 — job management endpoints and inline scripts
- *(service)* Phase 3 — queue and state inspection endpoints
- *(service)* Add configurable bind address (#34)

### 🐛 Bug Fixes

- *(service)* Add JSONPath support to GET /state/:namespace/:key

### 🔨 Refactoring

- Change PUT /jobs/:id to PATCH (partial update semantics)
- Remove deprecated POST enable/disable aliases
- DRY toggle route and harden tool helper
- DRY job-not-found constant, eliminate SELECT-before-UPDATE, add @module tags
- Extract shared route test harness, fix corrupted emoji in slack notifier
- Complete SOLID/DRY sweep — field-map update builder, single-query queue status, shared test fixtures, fix unimplemented overlap policy, CLI rrstack validation

### 📚 Documentation

- Add @module TSDoc tags to all source modules

### 🧪 Testing

- Split large test files (routes, scheduler) to respect 300 LOC limit

## [0.5.0] - 2026-03-21

### ⚙️ Chores

- Adopt @karmaniverous/jeeves ^0.2.0 core SDK (#33) ([#33](https://github.com/karmaniverous/jeeves-runner/pull/33))

## [0.4.1] - 2026-03-19

No changes to this package.

## [0.4.0] - 2026-03-18

### 🐛 Bug Fixes

- Add tagPrefix to auto-changelog config for monorepo tags

### 📚 Documentation

- Sync documentation with v0.3.1 implementation

### ⚙️ Chores

- Remove stale plantuml from knip ignoreBinaries

## [0.3.1] - 2026-03-04

### 🐛 Bug Fixes

- Add PRAGMA busy_timeout=5000 to prevent SQLITE_BUSY errors

## [0.3.0] - 2026-03-03

### 🚀 Features

- Restructure as npm workspaces monorepo
- [**breaking**] Remove cursor backward-compat aliases, rename to state API

getCursor/setCursor/deleteCursor removed from RunnerClient and StateOps interfaces. Use getState/setState/deleteState instead.

- Remove cursor aliases from state-ops.ts and client.ts
- Rename cursorCleanupIntervalMs → stateCleanupIntervalMs in config schema
- Rename cleanExpiredCursors → cleanExpiredState in maintenance
- Update all test descriptions and assertions
- Remove redundant backward-compat test suite (was testing cursor→state aliases)
- Delete stale .rollup.cache
- 106 tests passing (6 removed with redundant compat suite)


- Change default port from 3100 to 1937
- Add service install/uninstall CLI command (Linux/Windows/macOS)
- Add validate, init, and config-show CLI commands

### 🐛 Bug Fixes

- Update typedoc, knip, and stan configs for monorepo paths
- Resolve all tsdoc and typedoc warnings

### 🔨 Refactoring

- Code review cleanup — trim trivial tests, merge notification helper, add maintenance coverage

### 📚 Documentation

- Add service and plugin guides, architecture diagrams, fix typedoc config

### ⚙️ Chores

- Update dependencies (eslint-plugin-tsdoc, @types/node)

### 💼 Other

- Resolve conflicts with main (keep next structure)
