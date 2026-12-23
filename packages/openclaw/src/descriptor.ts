/**
 * The plugin-side jeeves component descriptor for the runner: names, packages, default port and the service start command `runner_service install` registers; a pass-through config schema (the service owns its config).
 *
 * @module descriptor
 */

import {
  getPackageVersion,
  type JeevesComponentDescriptor,
  RUNNER_PORT,
} from '@karmaniverous/jeeves';

import { serviceStartCommand } from './serviceStart.js';

/** Plugin-side component descriptor (the service runs itself; `run` is a no-op). */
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
  // What `runner_service install` registers: the same command as the
  // service's own descriptor, with absolute paths (serviceStart.ts).
  startCommand: (configPath: string) => serviceStartCommand(configPath),
  run: () => Promise.resolve(),
};
