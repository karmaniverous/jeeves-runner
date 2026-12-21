# Changelog

All notable changes to this project will be documented in this file.

## [0.17.0] - 2026-12-21

### 💼 Other

- Updated core
- Updated sdk
## [0.16.0] - 2026-12-14

### 💼 Other

- Updated core
- Updated sdk

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.16.0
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
- Updated sdk

### 🚜 Refactor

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

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.15.0
## [0.14.0] - 2026-11-12

### 💼 Other

- Updated core
- Updated sdk

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.14.0
## [0.14.0-2] - 2026-11-12

### 🐛 Bug Fixes

- *(service)* Alert on_failure when a run's execution throws (#137)

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.14.0-2
## [0.14.0-1] - 2026-11-12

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

- Address review - REAL-valued row columns, typed JR_RESULT, more wire scenarios, OpenAPI rebuild on bump (#127)
- Address review of the error contract (#136)

### 💼 Other

- Updated dependencies
- Updated core
- Updated sdk

### 📚 Documentation

- Catalog, OpenAPI, SDK and trigger behaviour across READMEs, guides and the skill (#127)

### 🧪 Testing

- Record the 0.14.0-0 wire baseline for every route and outcome (#127)
- *(openclaw)* Record the 0.12.0-0 tool baseline (#127)
- Close coverage gaps; share the error-body wording via errorBodyText (#127)

### ⚙️ Miscellaneous Tasks

- Take @karmaniverous/jeeves 0.9.2 (exact) and fix stale script-helper docs (#127)
- Take @karmaniverous/jeeves 0.11.0 (exact) in every package (#136)
- Release @karmaniverous/jeeves-runner v0.14.0-1
## [0.14.0-0] - 2026-11-09

### 🐛 Bug Fixes

- Open dequeue and applyPlan transactions with BEGIN IMMEDIATE (#126)
- *(gateway)* Parse /tools/invoke results by their real shape with Zod (#125)
- *(cli)* Find the standard runner config or refuse, print config and DB paths; read-only sync-jobs --dry-run (#122, #123)
- *(queue)* Parse dequeued payloads before COMMIT; same-thread queue-ops tests

### 💼 Other

- Updated core

### 🚜 Refactor

- *(db)* Share the busy_timeout pragma; dry-run tests on a path with space, # and % (#123)

### 📚 Documentation

- CLI config resolution, path header and read-only dry run (#122, #123)
- Warn that a relative dbPath resolves against the working directory (#122)

### 🧪 Testing

- *(cli)* Cover default stderr/stdout routing and the sync-jobs action exit (#122)

### ⚙️ Miscellaneous Tasks

- Require Node >=24.22.2 in every package, CI on Node 24 only (#132)
- Release @karmaniverous/jeeves-runner v0.14.0-0
## [0.13.0] - 2026-10-14

### 🐛 Bug Fixes

- *(release)* GitHub release notes and changelog use the new version tag

### 💼 Other

- [JEEVES-0] chore(deps): jeeves 0.7.0 and dependency updates

- @karmaniverous/jeeves 0.6.0 -> 0.7.0 (exact) in core, service, openclaw
- all other dependencies to latest within peer constraints; typescript
  held at ^6.0.3 (typescript-eslint 8.71.2 peers typescript <6.1.0);
  happy-dom 20 -> 21
- plugin tests: fetchJson now passes its default timeout signal (jeeves#119)
- [JEEVES-0] fix: no default launcher timeout, trigger status codes, release notes

- core: a manifest without timeout_seconds means no timeout; remove
  DEFAULT_LAUNCHER_TIMEOUT_MS (#119)
- service: typed scheduler errors; POST /jobs/:id/run returns 404/409/500;
  CLI trigger exits 1 on a non-OK response (#118)
- openclaw: runner_trigger uses a 30-minute client timeout (jeeves 0.7.0
  fetchJson defaults to 2 minutes; the route waits for the job)
- release-it: releaseNotes use git-cliff --unreleased
  (karmaniverous/npm-package-template-ts#30)

Closes #118
Closes #119
- [JEEVES-0] fix: address PR #121 review

- CLI trigger reads the body as text so a non-JSON error still reports
  the HTTP status (adds 502 test)
- docs: no-timeout applies to script jobs; session jobs keep the
  5-minute session default
- Updated core

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.13.0
## [0.12.0] - 2026-10-13

### 💼 Other

- [116] feat: sync-jobs from jeeves-scripts list --json; shared manifest mapping in runner-core

- core: pure manifestEntryToJob mapping, list --json schemas, launcher path
  normalisation (DD#61, DD#62, DD#70); scriptsDir config, jobsDir deprecated (DD#64)
- core: update schema built from a defaults-free base so omitted fields stay
  unchanged on PATCH (#114, DD#75)
- service: sync-jobs --scripts-dir/--dry-run/--reset-enabled/--prune; enabled set
  on insert only with drift report (#103, DD#65); manifest schedule applied and
  reverts reported (DD#66); prerequisite informational and printed on add (DD#76);
  orphans disabled only with --prune, never deleted (DD#69); fatal list failures
  write nothing (DD#63); single transaction

Refs #116, #103, #114
- [116] fix: compare path scripts after normalisation so equivalent launcher paths are not rewritten (DD#70)
- [116] fix: pass the release tag to git-cliff so releases are not filed under [unreleased]

Refs #115
- [116] fix: record and alert scheduled runs skipped at maxConcurrency (no retry)

A scheduled fire that hits maxConcurrency now writes a runs row
(status skipped, error 'max_concurrency: n/max running (...)') and alerts the
job's on_failure, falling back to notifications.defaultOnFailure. Retry is
deferred (DD#73).

Refs #113
- [116] feat!: remove init-scripts command

BREAKING CHANGE: jeeves-runner init-scripts is removed (no stub). New script
projects use npx @karmaniverous/jeeves-scripts-core init.

Refs #116
- [116] docs: sync-jobs from jeeves-scripts, scriptsDir/jobsDir, maxConcurrency skips, launcher schedule-revert warnings

Refs #116, #113
- [116] feat: 10s default timeout for launcher jobs; review fixes

- core: DEFAULT_LAUNCHER_TIMEOUT_MS (10s) for manifests without
  timeout_seconds, applied on insert only (DD#71)
- docs: stop recommending a tsx runners entry; generic runners example;
  document the 10s default
- tests: exact --dry-run report output; list --json timeout is fatal;
  default timeout on insert only

Refs #116
- [116] feat: defaultOnFailure/defaultOnSuccess as per-job fallbacks; SOLID/DRY pass

- scheduler: one resolveChannels helper; job result alerts and #113 skip
  alerts fall back to notifications.defaultOnFailure/defaultOnSuccess (DD#77)
- core: mapping reports the fields a manifest specifies (JobField,
  OPTIONAL_JOB_KEYS, specifiedJobFields) so every consumer gets
  omitted-means-unchanged
- service: one toDesiredJob row builder for both sync sources; recordSkip and
  errorMessage helpers; runSyncCommand returns an exit code (testable)
- tests: in-process sync-command suite incl. real-launcher end to end;
  deterministic #113 tests; channel fallback; legacy validation and I/O
  errors; transaction rollback; report labels; CLI flag wiring end to end
  (replaces --help string test)
- docs: fallback semantics in README, configuration guide and skill

Refs #116
- [116] fix: address Copilot review on #117

- sync: orphan detection uses every manifested id, so an entry skipped for
  an invalid schedule is never pruned
- core: explicit timeout_seconds: null means no timeout; only an absent key
  gets the 10s default
- legacy sync: unreadable jobs dir counts as a skip
- scheduler: failure alerts (#113 skip and startup) catch and log
  notifier errors; alert helpers moved to scheduler/alerts.ts
- tests: typed output mock; split oversized test files (sync-scripts,
  sync-orphans, run-scripts-list, sync-jobs.cli, job-routes.fields) with
  a shared scripts-sync harness; regression tests for each fix

Refs #116, #113
- [116] chore(release): name GitHub releases <package>@<version>

Refs #116
- Updated core

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.12.0
## [0.11.0] - 2026-09-29

### 💼 Other

- [104] chore: remove stan support
- [104] updated jeeves
- Updated core

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.11.0
## [0.11.0-2] - 2026-09-28

### 💼 Other

- [104] chore(deps): pin @karmaniverous/jeeves 0.6.0-9
- [104] updated core
- [104] chore: release @karmaniverous/jeeves-runner v0.11.0-2
## [0.11.0-1] - 2026-09-27

### 💼 Other

- [104] fix: tests and typecheck read source, not dist

Service and openclaw vitest configs alias, and tsconfigs path-map,
@karmaniverous/jeeves-runner-core to packages/core/src, so typecheck and
tests pass on a clean checkout with no dist/. The rollup TS and dts
plugins override paths so the build still types against built core and
keeps it external. CLI tests run the CLI from source via tsx, and the
service test script no longer builds first.

Closes #112
- [104] fix(release): update root package-lock in after:bump hook
- [104] chore(deps): pin @karmaniverous/jeeves 0.6.0-8
- [104] updated core
- [104] chore: release @karmaniverous/jeeves-runner v0.11.0-1
## [0.11.0-0] - 2026-09-27

### 💼 Other

- [104] chore(deps): ncu -u --peer across all packages (reject @karmaniverous/jeeves)
- [104] style: apply prettier 3.9 formatting to service sources
- [104] chore(knip): remove unused zod dependency from packages/service
- [104] chore(prettier): format docs/config files; ignore generated CHANGELOG.md
- [104] feat: move core and service to @karmaniverous/jeeves 0.6.0-4; drop v0.x TOOLS.md descriptor fields
- [104] chore(deps): pin @karmaniverous/jeeves 0.6.0-6
- [104] fix(release): use --github.preRelease for release-it 21
- [104] fix(service): write config apply to the --config file, not relative to cwd (#109)
- [104] refactor(service): drop node:sqlite shim in favour of @types/node (#111)
- [104] fix(deps): runner-core ^0.2.2-0 for single core copy; engines node >=22.13 (#108, #110)
- [104] chore(deps): pin @karmaniverous/jeeves 0.6.0-7
- [104] chore: release @karmaniverous/jeeves-runner v0.11.0-0
## [0.10.1] - 2026-07-15

### 💼 Other

- [93-95] fix: complete 0.10.1 spec gaps (#93, #95, #97)

- Remove timeout from DispatchOptions, dispatchSession, runDispatcher (#93)
- Add script-vs-session env/args scheduler test (#95)
- Sync openclaw.plugin.json version to 0.8.0 (#97)
- Add release-it after:bump hook to auto-sync manifest version
- Fix stale JSDoc on ExecutionOptions.jobEnv
- DRY: extract skip() helper in syncJobs
- Add reconcile-loop prevention tests for never-firing schedules
- Remove redundant weak migration version test
- Sync docs: remove timeout from script-helpers.md, add runners/outputChannel
- Sync docs: add Endpoint/HttpMethod to core README exports
- Sync docs: fix runs/queues/queue_items table schemas in architecture.md
- Sync docs: add queue/state endpoint sections to api-reference.md
- Sync docs: update job response examples with env/args/output_channel fields
- Updated core

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.10.1
## [0.10.0] - 2026-07-15

### 💼 Other

- [92-95] feat: flat RRStack defense, env precedence fix, 0.10.0 tests (#92, #95) (#99)

Co-authored-by: jgs-jeeves <jgs-jeeves@users.noreply.github.com> ([#99](https://github.com/karmaniverous/jeeves-runner/pull/99))
- [91-96] fix: SOLID/DRY review -- contract types, error handling, test utils (#94, #92)
- [91-96] test: replace trivial tests, add cron-registry + sync-jobs coverage
- [91-96] docs: sync guides, README, and plugin manifest with 0.10.1 changes
- [91-96] fix: prevent reconcile retry loop for never-firing schedules

Store schedule string for failed registrations so reconcile only
retries when the schedule actually changes. Clean up schedule strings
for disabled/deleted never-firing jobs.

Resolves copilot review comment on PR #100.
- Updated core

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.10.0
## [0.9.17] - 2026-06-13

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
- [77] feat: wire catalog derivation end-to-end

Plugin:
- Add @karmaniverous/jeeves-runner-core dependency
- Add catalogTool() helper that derives method, description from RUNNER_ENDPOINTS
- Refactor all 16 custom tools (runnerTools, inspectionTools, managementTools) to use catalogTool()
- Fix test mock to include DEFAULT_BIND_ADDRESS for core import chain

Service:
- routes.ts: reference getEndpoint() for /status and /jobs paths

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>
- [77] [89] fix: guard JSON.parse for job env/args with try/catch

Malformed JSON in the env or args DB columns would crash the scheduler.
Wrap parsing in try/catch with a warn-level log. Job proceeds without
the malformed env/args rather than failing to start.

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

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.9.17
## [0.9.16] - 2026-06-11

### 💼 Other

- Updated deps

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.9.16
## [0.9.15] - 2026-05-31

### 💼 Other

- [87] feat: add jobsDir config field and sync-jobs command (#87)

Add optional jobsDir field to runnerConfigSchema for specifying job
definition file locations. Add sync-jobs CLI command that reads JSON
files from the jobs directory and upserts job definitions into the
SQLite database with schedule validation.

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>
- [87] fix: use UPSERT, guard inline scripts, validate field types (review feedback)
- Updated core

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.9.15
## [0.9.14] - 2026-05-30

### 🐛 Bug Fixes

- Bump @karmaniverous/jeeves to ^0.5.11 across all packages

### 💼 Other

- Updated core

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.9.14
## [0.9.13] - 2026-05-29

### 💼 Other

- [81] chore: update dependencies

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.9.13
## [0.9.12] - 2026-05-18

### 💼 Other

- [81] feat: config harmonization (gatewayUrl, gatewayApiKey, logging) #81

Replace nested gateway.url/gateway.tokenPath with flat gatewayUrl/gatewayApiKey.
Replace log.level/log.file with logging.level/logging.file.
Add backward-compat preprocess transform for old config shape.
gatewayApiKey is a direct string value (no more file indirection via tokenPath).

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>
- [81] fix: update stale error message and add combined migration test

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>
- Updated dependency

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.9.12
## [0.9.11] - 2026-05-16

### 🐛 Bug Fixes

- Pin jeeves-runner-core dependency to ^0.1.1

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.9.11
## [0.9.10] - 2026-05-16

### 💼 Other

- [ISSUES-50] fix: resolve dispatcher issues and update skill docs (#50, #64, #70, #78)

- Use resolveCommand() in dispatchSession instead of hardcoded 'node' (#78)
- Add runners option to DispatchOptions for custom command resolution
- Fix session completion polling to use status from sessions_list (#70)
- Fall back to history-based check when session not in sessions_list
- Add outputChannel to job schema and DB migration (#64)
- Change dispatchSession to capture stdout and return DispatchResult
- Update SKILL.md with script authoring reference and job patterns (#50)
- Add tests for resolveCommand in dispatchSession, status-based completion,
  outputChannel schema validation, and stdout capture

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>
- [ISSUES-50] fix: cache trimmed stdout, keep String() for lint compliance (review feedback)

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.9.10
## [0.9.9] - 2026-05-13

### 🚀 Features

- Create @karmaniverous/jeeves-runner-core package (#73)

### 🐛 Bug Fixes

- Resolve lint warnings in config schema files

### ⚙️ Miscellaneous Tasks

- Add npm publish safety net (.npmignore + gitignore *.local)
- Move changelog generation to after:bump hook
- Migrate changelog from auto-changelog to git-cliff (#75)
- Bump @karmaniverous/jeeves to ^0.5.10
- Apply minor/patch dependency updates via ncu
- Standardize all packages to rollup with TS config
- Release @karmaniverous/jeeves-runner v0.9.9
## [0.9.8] - 2026-05-03

### 💼 Other

- Updated jeeves-core

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.9.8
## [0.9.7] - 2026-04-22

### 💼 Other

- Updated jeeves core

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.9.7
## [0.9.6] - 2026-04-15

### 💼 Other

- Updated jeeves-core

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.9.6
## [0.9.5] - 2026-04-08

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.9.5
## [0.9.4] - 2026-04-05

### 💼 Other

- Unhoisted jeeves

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.9.4
## [0.9.3] - 2026-04-05

### 💼 Other

- Hoisted jeeves
- Removed knip from packages

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.9.3
## [0.9.2] - 2026-04-05

### 🐛 Bug Fixes

- Resolve runner version at runtime instead of build time

### 💼 Other

- [65] fix: remove redundant replace plugin from runner rollup config
- [67] fix: consume core importMetaUrl in plugin CLI, bump @karmaniverous/jeeves to ^0.5.4

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.9.2
## [0.9.1] - 2026-04-05

### ⚙️ Miscellaneous Tasks

- Update dependencies, bump @karmaniverous/jeeves to ^0.5.3
- Release @karmaniverous/jeeves-runner v0.9.1
## [0.9.0] - 2026-04-03

### 🚀 Features

- Bump @karmaniverous/jeeves to ^0.5.1
- Bump @karmaniverous/jeeves to ^0.5.1

### 🐛 Bug Fixes

- Resolve all build/docs warnings

### 🚜 Refactor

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

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.9.0
## [0.8.3] - 2026-03-31

### 💼 Other

- [CORE-046] chore(core): integrate 0.4.6 init fix

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.8.3
## [0.8.2] - 2026-03-30

### 🐛 Bug Fixes

- *(core)* Integrate descriptor run callback

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.8.2
## [0.8.1] - 2026-03-30

### 🐛 Bug Fixes

- *(service)* Correct startCommand path doubling in descriptor

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.8.1
## [0.8.0] - 2026-03-30

### 🚀 Features

- *(service)* Implement v0.8.0 Phase 1 foundation tasks\n\nP1.1: Config path migration - migrateConfig() function with auto-migration\n      from legacy flat config to nested directory layout (#42)\nP1.2: Bind address - replace hardcoded 127.0.0.1 default with\n      DEFAULT_BIND_ADDRESS from @karmaniverous/jeeves (#42)\nP1.3: Version reporting fix - inject version at build time via\n      @rollup/plugin-replace instead of runtime package.json reads (#39, #26)\nP1.4: Session executor validation - added comprehensive tests verifying\n      type='session' flows correctly through cron-registry -> scheduler ->\n      session-executor for both manual triggers and scheduled fires (#43)\nP1.5: RRStack reconciliation fix - track next fire times in cron-registry\n      and re-register jobs whose fire time is in the past during\n      reconciliation, preventing stale timers after failed re-arms (#44)\nP1.6: Script utilities hoist - copied and genericized fs-utils, shell,\n      run-script, runner-client, google-auth, spawn-worker, and\n      slack-workspace from jeeves-runner-scripts into client/ (#49)\n\nAlso fixes pre-existing TSDoc lint warnings in executor.ts.
- Implement v0.8.0 Phase 2 — descriptor + independent plugin work
- Implement v0.8.0 Phase 3 — factory consumers
- *(service)* Add init-scripts CLI command

### 🐛 Bug Fixes

- *(service)* Resolve TSDoc warnings in google-auth
- Require Node >=22 (node:sqlite), skip Node 20 in CI

### 🚜 Refactor

- *(service)* Remove redundant version prop from route/server deps
- *(service)* DRY — extract shared pino options builder and CLI withDb helper
- Address Gemini PR review feedback

### 📚 Documentation

- Full documentation audit for v0.8.0 Component SDK adoption
- Add script helpers guide, update index.md patterns, README helpers table

### 🧪 Testing

- Audit branch coverage — remove trivial tests, add missing tests

### ⚙️ Miscellaneous Tasks

- Bump @karmaniverous/jeeves to ^0.4.3 in service and openclaw packages
- Update all dependencies including @karmaniverous/jeeves ^0.4.4 (Zod v4)
- Release @karmaniverous/jeeves-runner v0.8.0
## [0.7.4] - 2026-03-29

### 🐛 Bug Fixes

- *(service)* Add require condition to exports map for CJS compatibility

### 💼 Other

- [47] feat(service): replace tsRunner with configurable runners map keyed by extension

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.7.4
## [0.7.3] - 2026-03-29

### 💼 Other

- [45] feat(service): add configurable tsRunner for TypeScript scripts

### 🧪 Testing

- Skip .cmd and .ps1 executor tests on non-Windows platforms

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.7.3
## [0.7.2] - 2026-03-25

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.7.2
## [0.7.1] - 2026-03-23

### ⚙️ Miscellaneous Tasks

- Bump rrstack to 0.17.1 (fixes minutely nextEvent hang)
- Release @karmaniverous/jeeves-runner v0.7.1
## [0.7.0] - 2026-03-22

### ⚙️ Miscellaneous Tasks

- Update core dependency to v0.3.0 and migrate /health to /status (#36, #37)
- Release @karmaniverous/jeeves-runner v0.7.0
## [0.6.0] - 2026-03-22

### 🚀 Features

- *(service)* Phase 1 — scheduling foundation with RRStack support
- *(service)* Phase 2 — job management endpoints and inline scripts
- *(service)* Phase 3 — queue and state inspection endpoints
- *(service)* Add configurable bind address (#34)

### 🐛 Bug Fixes

- *(service)* Add JSONPath support to GET /state/:namespace/:key

### 🚜 Refactor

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

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.6.0
## [0.5.0] - 2026-03-21

### ⚙️ Miscellaneous Tasks

- Adopt @karmaniverous/jeeves ^0.2.0 core SDK (#33) ([#33](https://github.com/karmaniverous/jeeves-runner/pull/33))
- Release @karmaniverous/jeeves-runner v0.5.0
## [0.4.1] - 2026-03-19

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.4.1
## [0.4.0] - 2026-03-18

### 🐛 Bug Fixes

- Add tagPrefix to auto-changelog config for monorepo tags

### 📚 Documentation

- Sync documentation with v0.3.1 implementation

### ⚙️ Miscellaneous Tasks

- Remove stale plantuml from knip ignoreBinaries
- Release @karmaniverous/jeeves-runner v0.4.0
## [0.3.1] - 2026-03-04

### 🐛 Bug Fixes

- Add PRAGMA busy_timeout=5000 to prevent SQLITE_BUSY errors

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner v0.3.1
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

### 💼 Other

- Resolve conflicts with main (keep next structure)

### 🚜 Refactor

- Code review cleanup — trim trivial tests, merge notification helper, add maintenance coverage

### 📚 Documentation

- Add service and plugin guides, architecture diagrams, fix typedoc config

### ⚙️ Miscellaneous Tasks

- Update dependencies (eslint-plugin-tsdoc, @types/node)
- Release @karmaniverous/jeeves-runner v0.3.0
