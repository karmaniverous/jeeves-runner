/**
 * The command an OS service manager (NSSM, systemd, launchd) runs to start jeeves-runner, for the plugin's `runner_service install`: `node <global npm root>/@karmaniverous/jeeves-runner/<bin> start --config <path>`, absolute paths only. Reads the environment and the file system; spawns `npm root -g` when `JEEVES_GLOBAL_ROOT` is unset.
 *
 * @module serviceStart
 */

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** The service package's CLI, relative to its package directory (its `bin`). */
export const SERVICE_CLI = join('dist', 'cli', 'jeeves-runner', 'index.js');

/** The service package's directory under a global `node_modules`. */
const SERVICE_DIR = join('@karmaniverous', 'jeeves-runner');

/** What {@link serviceStartCommand} reads, injectable for tests. */
export interface ServiceStartDeps {
  /** Environment (`JEEVES_GLOBAL_ROOT`). */
  env: NodeJS.ProcessEnv;
  /** Absolute path of the Node.js executable. */
  execPath: string;
  /** The global `node_modules` directory (`npm root -g`), or undefined. */
  npmRootGlobal: () => string | undefined;
  /** Whether a file exists. */
  exists: (path: string) => boolean;
}

/**
 * `npm root -g`, or undefined when npm fails.
 *
 * @returns The global `node_modules` directory.
 */
function npmRootGlobal(): string | undefined {
  const res = spawnSync('npm', ['root', '-g'], {
    encoding: 'utf8',
    // npm is a .cmd shim on Windows, which needs a shell.
    shell: process.platform === 'win32',
    timeout: 30_000,
  });
  const root = res.status === 0 ? res.stdout.trim() : '';
  return root === '' ? undefined : root;
}

const DEFAULT_DEPS: ServiceStartDeps = {
  env: process.env,
  execPath: process.execPath,
  npmRootGlobal,
  exists: existsSync,
};

/**
 * The start command for the jeeves-runner service, as the service's own
 * descriptor builds it (`start --config <path>`), with the CLI found in the
 * global npm root: `JEEVES_GLOBAL_ROOT` when set (as jeeves' content lookup
 * reads it), else `npm root -g`.
 *
 * @param configPath - The runner config file the service starts with.
 * @param deps - Environment, Node path, npm root and file check.
 * @returns `[node, cli, 'start', '--config', configPath]`.
 * @throws Error when the global root can't be found or the service isn't
 *   installed there, so no service is registered that can't start.
 */
export function serviceStartCommand(
  configPath: string,
  deps: ServiceStartDeps = DEFAULT_DEPS,
): string[] {
  const configured = deps.env.JEEVES_GLOBAL_ROOT?.trim();
  const root =
    configured === undefined || configured === ''
      ? deps.npmRootGlobal()
      : configured;
  if (root === undefined)
    throw new Error(
      'Cannot find the global npm root: set JEEVES_GLOBAL_ROOT, or make npm available to the gateway.',
    );
  const cli = join(root, SERVICE_DIR, SERVICE_CLI);
  if (!deps.exists(cli))
    throw new Error(
      `@karmaniverous/jeeves-runner is not installed globally (no ${cli}). Install it with \`npm install -g @karmaniverous/jeeves-runner\` (or \`jeeves install\`), then retry.`,
    );
  return [deps.execPath, cli, 'start', '--config', configPath];
}
