# Changelog

All notable changes to this project will be documented in this file.

## [0.15.0] - 2026-12-21

### 💼 Other

- Updated core
## [0.14.0] - 2026-12-14

### 💼 Other

- Updated core

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-openclaw v0.14.0
## [0.13.0] - 2026-12-08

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

- *(openclaw)* Runner_service install registers a start command that works
- *(openclaw)* Find the service as jeeves finds global packages (review of PR 147)
- *(openclaw)* Try each global root once; read JEEVES_GLOBAL_ROOT as jeeves does (delta review)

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
- Replace: true deletes a secret left out; sync-jobs names its source (delta review)
- The rest of the delta-review fixes (ad87ecf applied only the first)
- *(skill)* One sync-jobs command line for the launcher schedule step
- Docs, test(openclaw): NSSM log paths; npm's relative answer made absolute (review 6234874956)

- Guide: NSSM's log paths are set in separate unquoted `nssm set` calls,
  so a home directory with a space makes install fail or mis-set the
  logs (register by hand), rather than giving a service that won't
  start; launchd is not affected (nit 1).
- Test: npm answering a relative root resolves to an absolute CLI path,
  so dropping the resolve in `at` fails a test of its own (nit 2).

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01SoSEtZbPLauD3wmZ9S9eW4
- *(openclaw)* Drop the NSSM log-path claim (review 6234941669)

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-openclaw v0.13.0
## [0.12.0] - 2026-11-12

### 🐛 Bug Fixes

- *(service)* Alert on_failure when a run's execution throws (#137)

### 💼 Other

- Updated core
- Updated sdk

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-openclaw v0.12.0
## [0.12.0-1] - 2026-11-12

### 🚀 Features

- *(core)* RUNNER_CATALOG with wire schemas; deprecate RUNNER_ENDPOINTS and contracts (#127)
- *(sdk)* New @karmaniverous/jeeves-runner-sdk client built on the catalog (#127)
- *(openclaw)* Run the runner tools through the SDK, standard tools from the catalog (#127)
- *(openclaw)* Tool definitions from the catalog with the 0.12.0-0 parameter names (DD#91, #127)
- *(openclaw)* [**breaking**] Tool error text carries the runner's standard error body (#136)

Tool error texts carry the new body. Branch on its `code`. For example:

| Tool failure | 0.12.0-0 text | Now |
| --- | --- | --- |
| Unknown job | `Error: HTTP 404: {"error":"Job not found"}` | `Error: HTTP 404: {"statusCode":404,"code":"RUNNER_JOB_NOT_FOUND","error":"Not Found","message":"Job not found: <id>"}` |
| runner_trigger at maxConcurrency | `Error: HTTP 409: {"error":"Max concurrency reached"}` | `Error: HTTP 409: {"statusCode":409,"code":"RUNNER_MAX_CONCURRENCY",...}` |
| runner_trigger, other failure | `Error: HTTP 500: {"error":"<the error text>"}` | `Error: HTTP 500: {"statusCode":500,"code":"RUNNER_TRIGGER_FAILED",...}` (fixed message) |
| Invalid schedule | `Error: HTTP 400: {"error":"<message>"}` | `Error: HTTP 400: {"statusCode":400,"code":"RUNNER_INVALID_SCHEDULE",...}` |
| runner_create_job, existing id | `Error: HTTP 500: {...,"message":"UNIQUE constraint failed: jobs.id"}` | `Error: HTTP 409: {"statusCode":409,"code":"RUNNER_JOB_EXISTS",...}` |



### 🐛 Bug Fixes

- Address review - REAL-valued row columns, typed JR_RESULT, more wire scenarios, OpenAPI rebuild on bump (#127)
- Address review of the error contract (#136)

### 💼 Other

- Updated dependencies
- Updated core
- Updated sdk

### 🧪 Testing

- *(openclaw)* Record the 0.12.0-0 tool baseline (#127)
- Close coverage gaps; share the error-body wording via errorBodyText (#127)

### ⚙️ Miscellaneous Tasks

- Take @karmaniverous/jeeves 0.9.2 (exact) and fix stale script-helper docs (#127)
- Take @karmaniverous/jeeves 0.11.0 (exact) in every package (#136)
- Release @karmaniverous/jeeves-runner-openclaw v0.12.0-1
## [0.12.0-0] - 2026-11-09

### 💼 Other

- Updated core

### 📚 Documentation

- *(skill)* Trim jeeves-runner skill description to 143 chars
- CLI config resolution, path header and read-only dry run (#122, #123)
- Warn that a relative dbPath resolves against the working directory (#122)

### ⚙️ Miscellaneous Tasks

- Require Node >=24.22.2 in every package, CI on Node 24 only (#132)
- Release @karmaniverous/jeeves-runner-openclaw v0.12.0-0
## [0.11.0] - 2026-10-14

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

- Release @karmaniverous/jeeves-runner-openclaw v0.11.0
## [0.10.0] - 2026-10-13

### 💼 Other

- [116] fix: pass the release tag to git-cliff so releases are not filed under [unreleased]

Refs #115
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
- [116] chore(release): name GitHub releases <package>@<version>

Refs #116
- Updated core

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-openclaw v0.10.0
## [0.9.0] - 2026-09-29

### 💼 Other

- [104] chore: remove stan support
- [104] updated jeeves
- Updated core

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-openclaw v0.9.0
## [0.9.0-3] - 2026-09-28

### 💼 Other

- [104] chore(deps): pin @karmaniverous/jeeves 0.6.0-9
- [104] updated core
- [104] chore: release @karmaniverous/jeeves-runner-openclaw v0.9.0-3
## [0.9.0-2] - 2026-09-27

### 💼 Other

- [104] chore(deps): pin @karmaniverous/jeeves 0.6.0-8
- [104] updated core
- [104] chore: release @karmaniverous/jeeves-runner-openclaw v0.9.0-2
## [0.9.0-1] - 2026-09-27

### 💼 Other

- [104] fix(deps): runner-core ^0.2.2-0 for single core copy; engines node >=22.13 (#108, #110)
- [104] style(openclaw): prettier-format openclaw.plugin.json
- [104] chore(release): prettier-format openclaw.plugin.json after bump
- [104] chore(deps): pin @karmaniverous/jeeves 0.6.0-7
- [104] fix: tests and typecheck read source, not dist

Service and openclaw vitest configs alias, and tsconfigs path-map,
@karmaniverous/jeeves-runner-core to packages/core/src, so typecheck and
tests pass on a clean checkout with no dist/. The rollup TS and dts
plugins override paths so the build still types against built core and
keeps it external. CLI tests run the CLI from source via tsx, and the
service test script no longer builds first.

Closes #112
- [104] fix(release): update root package-lock in after:bump hook
- [104] chore: release @karmaniverous/jeeves-runner-openclaw v0.9.0-1
## [0.9.0-0] - 2026-09-27

### 💼 Other

- [104] feat(openclaw)!: standard plugin on jeeves core 0.6.0 with lazy configRoot

- Move @karmaniverous/jeeves to 0.6.0-3 (exact; prerelease of jeeves#109).
- Remove the TOOLS.md ComponentWriter + async content cache, the
  createPluginCli install/uninstall bin (src/cli.ts), generateContent, and the
  unused serviceCommands module. The plugin writes no workspace files and is
  installed by `jeeves install` / `openclaw plugins install`.
- Resolve configRoot lazily (plugin config, then JEEVES_CONFIG_ROOT):
  register() always succeeds, logs one warning when unset, and defers core
  init() until it resolves. Standard toolset tools return a clear error naming
  both ways to set it until then.
- Tests: no-config registration, tool error, plugin config, env var, manifest
  has no configRoot default, skill frontmatter.
- npm audit fix (lockfile only) for fastify/fast-uri/find-my-way advisories.

BREAKING CHANGE: the `jeeves-runner-openclaw install|uninstall` CLI is
removed; install with `jeeves install` or `openclaw plugins install`.

Closes #104
Closes #106
- [104] chore(deps): ncu -u --peer across all packages (reject @karmaniverous/jeeves)
- [104] chore(prettier): format docs/config files; ignore generated CHANGELOG.md
- [104] fix(openclaw): gate only tools that read configRoot
- [104] feat(openclaw): pass lazy apiUrl to createPluginToolset; pin core 0.6.0-4
- [104] chore(deps): pin @karmaniverous/jeeves 0.6.0-6
- [104] fix(release): use --github.preRelease for release-it 21
- [104] chore: release @karmaniverous/jeeves-runner-openclaw v0.9.0-0
## [0.8.1] - 2026-07-15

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

- Release @karmaniverous/jeeves-runner-openclaw v0.8.1
## [0.8.0] - 2026-07-15

### 🐛 Bug Fixes

- Sync plugin manifest version to 0.7.13 (#97) ([#97](https://github.com/karmaniverous/jeeves-runner/pull/97))

### 💼 Other

- [91-96] fix: remove j:/config fallback, add env/args/output_channel to SKILL.md (#91, #96)
- [91-96] docs: sync guides, README, and plugin manifest with 0.10.1 changes
- Updated core

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-openclaw v0.8.0
## [0.7.13] - 2026-06-13

### 🐛 Bug Fixes

- Sync plugin manifest version to 0.7.12

### 💼 Other

- [77][89] feat: add output_channel, env, args to plugin tool descriptors

- Add output_channel, env (object), args (string array) to JOB_MUTABLE_FIELDS
- Fields automatically propagated to runner_create_job and runner_update_job tools
- buildJobBody picks up new fields via Object.keys iteration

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
- [77][89] docs: sync README, SKILL.md with new fields and config harmonization

README.md:
- jobs schema table: add output_channel, source_type, description, env, args
- runs trigger: remove 'retry' (DD#46)
- Quick Start config: gateway.url/tokenPath → gatewayUrl/gatewayApiKey, log → logging
- CLI table: add sync-jobs command

SKILL.md:
- jobs table listing: add output_channel, env, args
- Job parameters table: add output_channel, description, env, args with session-only notes

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>
- Updated core

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-openclaw v0.7.13
## [0.7.12] - 2026-06-11

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-openclaw v0.7.12
## [0.7.11] - 2026-05-30

### 🐛 Bug Fixes

- Externalize @karmaniverous/jeeves across core and openclaw packages
- Bump @karmaniverous/jeeves to ^0.5.11 across all packages
- Use import.meta.url for package.json resolution and add subpath externals

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-openclaw v0.7.11
## [0.7.10] - 2026-05-16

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

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-openclaw v0.7.10
## [0.7.9] - 2026-05-13

### 🚀 Features

- Add contracts.tools to openclaw plugin manifest (#72)

### ⚙️ Miscellaneous Tasks

- Add npm publish safety net (.npmignore + gitignore *.local)
- Move changelog generation to after:bump hook
- Migrate changelog from auto-changelog to git-cliff (#75)
- Bump @karmaniverous/jeeves to ^0.5.10
- Apply minor/patch dependency updates via ncu
- Standardize all packages to rollup with TS config
- Release @karmaniverous/jeeves-runner-openclaw v0.7.9
## [0.7.8] - 2026-05-03

### 💼 Other

- Updated jeeves-core

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-openclaw v0.7.8
## [0.7.7] - 2026-04-22

### 💼 Other

- Updated jeeves core

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-openclaw v0.7.7
## [0.7.6] - 2026-04-15

### 💼 Other

- Updated jeeves-core

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-openclaw v0.7.6
## [0.7.5] - 2026-04-08

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-openclaw v0.7.5
## [0.7.4] - 2026-04-05

### 💼 Other

- Unhoisted jeeves

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-openclaw v0.7.4
## [0.7.3] - 2026-04-05

### 💼 Other

- Removed knip from packages

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-openclaw v0.7.3
## [0.7.2] - 2026-04-05

### 💼 Other

- [67] fix: consume core importMetaUrl in plugin CLI, bump @karmaniverous/jeeves to ^0.5.4

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-openclaw v0.7.2
## [0.7.1] - 2026-04-05

### ⚙️ Miscellaneous Tasks

- Update dependencies, bump @karmaniverous/jeeves to ^0.5.3
- Release @karmaniverous/jeeves-runner-openclaw v0.7.1
## [0.7.0] - 2026-04-04

### 🚀 Features

- Bump @karmaniverous/jeeves to ^0.5.1
- Bump @karmaniverous/jeeves to ^0.5.1

### 🐛 Bug Fixes

- Correct getRunnerClient import source in SKILL.md
- Correct getRunnerClient import source in SKILL.md
- Resolve all build/docs warnings

### 🚜 Refactor

- Adopt core v0.5.1 APIs across runner and plugin
- Adopt core v0.5.1 APIs across runner and plugin

### 📚 Documentation

- Update skill, guides, and tests for v0.9.0 core adoption
- Update skill, guides, and tests for v0.9.0 core adoption

### 🧪 Testing

- Close coverage gaps for v0.9.0 core adoption
- Close coverage gaps for v0.9.0 core adoption

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-openclaw v0.7.0
## [0.6.2] - 2026-03-31

### 💼 Other

- [CORE-046] chore(core): integrate 0.4.6 init fix

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-openclaw v0.6.2
## [0.6.1] - 2026-03-30

### 🐛 Bug Fixes

- *(core)* Integrate descriptor run callback

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-openclaw v0.6.1
## [0.6.0] - 2026-03-30

### 🚀 Features

- Implement v0.8.0 Phase 2 — descriptor + independent plugin work
- Implement v0.8.0 Phase 3 — factory consumers

### 🐛 Bug Fixes

- Require Node >=22 (node:sqlite), skip Node 20 in CI

### 🚜 Refactor

- Address Gemini PR review feedback

### 📚 Documentation

- Full documentation audit for v0.8.0 Component SDK adoption
- Add script helpers guide, update index.md patterns, README helpers table

### 🧪 Testing

- Audit branch coverage — remove trivial tests, add missing tests

### ⚙️ Miscellaneous Tasks

- Bump @karmaniverous/jeeves to ^0.4.3 in service and openclaw packages
- Update all dependencies including @karmaniverous/jeeves ^0.4.4 (Zod v4)
- Release @karmaniverous/jeeves-runner-openclaw v0.6.0
## [0.5.1] - 2026-03-25

### 🐛 Bug Fixes

- *(openclaw)* Do not send Content-Type on bodyless DELETE requests

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-openclaw v0.5.1
## [0.5.0] - 2026-03-22

### ⚙️ Miscellaneous Tasks

- Update core dependency to v0.3.0 and migrate /health to /status (#36, #37)
- Release @karmaniverous/jeeves-runner-openclaw v0.5.0
## [0.4.0] - 2026-03-22

### 🚀 Features

- *(openclaw)* Add 10 management & inspection tools, update enable/disable to PATCH
- *(openclaw)* Show schedule format and source type in TOOLS.md content

### 🚜 Refactor

- Change PUT /jobs/:id to PATCH (partial update semantics)
- DRY toggle route and harden tool helper
- Complete SOLID/DRY sweep — field-map update builder, single-query queue status, shared test fixtures, fix unimplemented overlap policy, CLI rrstack validation

### 📚 Documentation

- Update SKILL.md, guides, and README for v0.6.0 tools

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-openclaw v0.4.0
## [0.3.0] - 2026-03-21

### ⚙️ Miscellaneous Tasks

- Adopt @karmaniverous/jeeves ^0.2.0 core SDK (#33) ([#33](https://github.com/karmaniverous/jeeves-runner/pull/33))
- Release @karmaniverous/jeeves-runner-openclaw v0.3.0
## [0.2.1] - 2026-03-19

### 💼 Other

- Bundle @karmaniverous/jeeves into plugin dist
- Remove dead local resolveWorkspacePath from helpers.ts (use core export)

### ⚙️ Miscellaneous Tasks

- Upgrade @karmaniverous/jeeves to 0.1.3, remove content copy (now inlined at build)
- Upgrade @karmaniverous/jeeves to 0.1.5 (workspace resolution fix)
- Upgrade @karmaniverous/jeeves to 0.1.4, use core resolveWorkspacePath
- Upgrade @karmaniverous/jeeves to 0.1.5 (workspace resolution fix)
- Upgrade @karmaniverous/jeeves to 0.1.6, add servicePackage + pluginPackage
- Release @karmaniverous/jeeves-runner-openclaw v0.2.1
## [0.2.0] - 2026-03-18

### 🚀 Features

- Adopt @karmaniverous/jeeves core in openclaw plugin

### 🐛 Bug Fixes

- Add tagPrefix to auto-changelog config for monorepo tags
- Derive component version from package.json instead of hard-coding

### 🚜 Refactor

- Use createAsyncContentCache from core, fix version to plugin version
- DRY - getApiUrl via getPluginConfig, extract shared jobId param schema

### 📚 Documentation

- Sync documentation with v0.3.1 implementation

### 🧪 Testing

- Add serviceCommands tests, strengthen generateContent + index coverage

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-openclaw v0.2.0
## [0.1.0] - 2026-03-03

### 🚀 Features

- Restructure as npm workspaces monorepo
- Add OpenClaw plugin with 7 runner tools, install CLI, and consumer skill

### 💼 Other

- Zeroed version

### 🚜 Refactor

- Code review cleanup — trim trivial tests, merge notification helper, add maintenance coverage

### 📚 Documentation

- Add service and plugin guides, architecture diagrams, fix typedoc config

### ⚙️ Miscellaneous Tasks

- Release @karmaniverous/jeeves-runner-openclaw v0.1.0
