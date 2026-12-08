/**
 * The runner plugin's tools, all built by jeeves `createPluginToolset` from `RUNNER_CATALOG` (#134): the four standard tools plus one tool per runner entry, named `runner_<snake_case entry>` (jeeves Decision 125). Pure: returns descriptors, registers nothing.
 *
 * @module runnerToolset
 */

import {
  type CatalogToolSelection,
  createPluginToolset,
  getPackageVersion,
  type JeevesComponentDescriptor,
  type PluginApiUrlResolver,
  RUNNER_PORT,
  type ToolDescriptor,
} from '@karmaniverous/jeeves';
import {
  RUNNER_CATALOG,
  type RunnerEntryName,
  TRIGGER_TIMEOUT_MS,
} from '@karmaniverous/jeeves-runner-core';

/** `:id` of the job entries, exposed as `jobId`. */
const JOB_ID = { inputAliases: { id: 'jobId' } } as const;

/** `:name` of the queue entries, exposed as `queueName`. */
const QUEUE_NAME = { inputAliases: { name: 'queueName' } } as const;

/**
 * The runner's own entries exposed as tools, with their settings. Every
 * catalog entry but the three standard ones (built by the toolset itself).
 * `triggerJob` waits for the job to finish, so its tool waits up to
 * `TRIGGER_TIMEOUT_MS` (30 min, DD#79) instead of jeeves' 120 s.
 */
export const RUNNER_TOOLS = {
  listJobs: true,
  createJob: true,
  jobDetail: JOB_ID,
  updateJob: JOB_ID,
  deleteJob: JOB_ID,
  enableJob: JOB_ID,
  disableJob: JOB_ID,
  updateScript: JOB_ID,
  triggerJob: { ...JOB_ID, timeoutMs: TRIGGER_TIMEOUT_MS },
  jobRuns: JOB_ID,
  listQueues: true,
  queueStatus: QUEUE_NAME,
  queuePeek: QUEUE_NAME,
  listNamespaces: true,
  queryState: true,
  queryCollection: true,
} as const satisfies Partial<
  Record<RunnerEntryName, true | CatalogToolSelection>
>;

/** Plugin-side component descriptor (the service handles startup). */
export const descriptor: JeevesComponentDescriptor = {
  name: 'runner',
  version: getPackageVersion(import.meta.url),
  servicePackage: '@karmaniverous/jeeves-runner',
  pluginPackage: '@karmaniverous/jeeves-runner-openclaw',
  defaultPort: RUNNER_PORT,
  // The plugin has no service-side config to validate. This pass-through
  // schema satisfies the descriptor contract; the plugin's own config is
  // validated by openclaw.plugin.json's configSchema.
  configSchema: {
    parse: (v: unknown) => v,
    safeParse: (v: unknown) => ({ success: true as const, data: v }),
  } as JeevesComponentDescriptor['configSchema'],
  configFileName: 'config.json',
  initTemplate: () => ({}),
  startCommand: () => ['node', 'index.js'],
  async run() {},
};

/**
 * All runner tools: `runner_status`, `runner_config`,
 * `runner_config_apply`, `runner_service` and one per {@link RUNNER_TOOLS}
 * entry.
 *
 * @param apiUrl - Runner URL, or a resolver evaluated on every call.
 * @returns The tool descriptors, in registration order.
 */
export function createRunnerToolset(
  apiUrl: string | PluginApiUrlResolver,
): ToolDescriptor[] {
  return createPluginToolset(descriptor, {
    apiUrl,
    catalog: RUNNER_CATALOG,
    tools: RUNNER_TOOLS,
  });
}
