/**
 * OpenClaw plugin for jeeves-runner.
 *
 * Thin HTTP client: every tool is built by jeeves `createPluginToolset` from
 * `RUNNER_CATALOG` and calls the jeeves-runner service (#134).
 * A standard OpenClaw plugin: it registers tools and ships its skill via the
 * manifest; it writes no workspace files. Installed by `jeeves install`.
 *
 * @packageDocumentation
 */

import type { PluginApi } from '@karmaniverous/jeeves';

import { createConfigRootGate } from './configRootGate.js';
import { getApiUrl } from './helpers.js';
import { createRunnerToolset } from './runnerToolset.js';
import { CONFIG_ROOT_READERS } from './toolGating.js';

/**
 * Register all runner tools with the OpenClaw plugin API.
 *
 * @remarks
 * Always succeeds, even with no plugin config: `configRoot` is resolved
 * lazily (see {@link createConfigRootGate}). Only tools that read
 * `configRoot` are gated (see {@link CONFIG_ROOT_READERS}); HTTP-only tools
 * work without it. `apiUrl` is resolved on every call.
 */
export default function register(api: PluginApi): void {
  const gate = createConfigRootGate(api);
  for (const tool of createRunnerToolset(() => getApiUrl(api))) {
    const readsConfigRoot = CONFIG_ROOT_READERS[tool.name];
    api.registerTool(
      readsConfigRoot ? gate.guard(tool, readsConfigRoot) : tool,
      { optional: true },
    );
  }
}
