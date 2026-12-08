/**
 * The plugin-side jeeves component descriptor for the runner: names, packages and default port, with a pass-through config schema (the service owns startup and config). Pure data.
 *
 * @module descriptor
 */

import {
  getPackageVersion,
  type JeevesComponentDescriptor,
  RUNNER_PORT,
} from '@karmaniverous/jeeves';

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
