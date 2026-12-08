/**
 * The command an OS service manager (NSSM, systemd, launchd) runs to start jeeves-runner, for the plugin's `runner_service install`: `<node> <global root>/@karmaniverous/jeeves-runner/<bin> start --config <path>`, absolute paths only. Reads the environment and file system; may spawn `npm root -g`.
 *
 * @module serviceStart
 */

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { posix, win32 } from 'node:path';

/** The service package's CLI under its package directory (its `bin`). */
const SERVICE_CLI = ['dist', 'cli', 'jeeves-runner', 'index.js'];

/** The service package's directory under a global `node_modules`. */
const SERVICE_DIR = ['@karmaniverous', 'jeeves-runner'];

/** How long `npm root -g` may take (jeeves' own lookup allows 15 s). */
export const NPM_ROOT_TIMEOUT_MS = 15_000;

/** What {@link serviceStartCommand} reads, injectable for tests. */
export interface ServiceStartDeps {
  /** Environment (`JEEVES_GLOBAL_ROOT`). */
  env: NodeJS.ProcessEnv;
  /** Absolute path of the running Node.js executable. */
  execPath: string;
  /** The running platform. */
  platform: NodeJS.Platform;
  /** The global `node_modules` directory (`npm root -g`), or undefined. */
  npmRootGlobal: () => string | undefined;
  /** Whether a file exists. */
  exists: (path: string) => boolean;
}

/**
 * `npm root -g`, or undefined when npm is missing, fails, is silent or
 * exceeds {@link NPM_ROOT_TIMEOUT_MS}.
 *
 * @returns The global `node_modules` directory.
 */
export function npmRootGlobal(): string | undefined {
  const options = {
    encoding: 'utf8' as const,
    timeout: NPM_ROOT_TIMEOUT_MS,
    windowsHide: true,
  };
  // npm is a .cmd shim on Windows, which needs a shell; one command string
  // (not args) avoids Node's DEP0190 warning for args with `shell: true`.
  const res =
    process.platform === 'win32'
      ? spawnSync('npm root -g', { ...options, shell: true })
      : spawnSync('npm', ['root', '-g'], options);
  const root = res.status === 0 ? res.stdout.trim() : '';
  return root === '' ? undefined : root;
}

/**
 * The running Node's own global `node_modules` (as jeeves' `nodePrefixRoot`):
 * `<bin>/node_modules` on Windows, `<prefix>/lib/node_modules` elsewhere.
 *
 * @param execPath - Absolute path of the Node.js executable.
 * @param platform - The platform.
 * @returns The directory.
 */
export function nodePrefixRoot(
  execPath: string,
  platform: NodeJS.Platform,
): string {
  const path = platform === 'win32' ? win32 : posix;
  const bin = path.dirname(execPath);
  return platform === 'win32'
    ? path.join(bin, 'node_modules')
    : path.join(path.dirname(bin), 'lib', 'node_modules');
}

const DEFAULT_DEPS: ServiceStartDeps = {
  env: process.env,
  execPath: process.execPath,
  platform: process.platform,
  npmRootGlobal,
  exists: existsSync,
};

/**
 * The start command for the jeeves-runner service, as the service's own
 * descriptor builds it (`start --config <path>`), run by the current Node
 * from the globally installed CLI.
 *
 * @remarks
 * Global roots are tried as jeeves' content lookup tries them (jeeves spec
 * 5.5, 5.16): `JEEVES_GLOBAL_ROOT` alone when set (made absolute); otherwise
 * the running Node's prefix, then `npm root -g`, which runs only when the
 * prefix doesn't hold the service. Every root is made absolute and tried
 * once; the first holding the CLI wins.
 *
 * @param configPath - The runner config file the service starts with.
 * @param deps - Environment, Node path, platform, npm and file check.
 * @returns `[node, cli, 'start', '--config', configPath]`.
 * @throws Error naming the roots tried when none holds the service, so no
 *   service is registered that can't start.
 */
export function serviceStartCommand(
  configPath: string,
  deps: ServiceStartDeps = DEFAULT_DEPS,
): string[] {
  const path = deps.platform === 'win32' ? win32 : posix;
  const cliUnder = (root: string) =>
    path.join(root, ...SERVICE_DIR, ...SERVICE_CLI);
  const tried: string[] = [];
  /**
   * The command if `root` holds the CLI; else records the path tried. A
   * root already tried (the Node prefix is usually npm's root too) is
   * skipped, as jeeves skips it.
   */
  const at = (root: string): string[] | undefined => {
    const cli = cliUnder(path.resolve(root));
    if (tried.includes(cli)) return undefined;
    if (deps.exists(cli))
      return [deps.execPath, cli, 'start', '--config', configPath];
    tried.push(cli);
    return undefined;
  };
  /** `npm root -g`'s command, spawned only when asked; none without a root. */
  const atNpmRoot = (): string[] | undefined => {
    const root = deps.npmRootGlobal();
    return root === undefined ? undefined : at(root);
  };
  // Read as jeeves reads it: any non-empty value is the setting.
  const configured = deps.env.JEEVES_GLOBAL_ROOT;
  const command = configured
    ? at(configured)
    : (at(nodePrefixRoot(deps.execPath, deps.platform)) ?? atNpmRoot());
  if (command) return command;
  throw new Error(
    `@karmaniverous/jeeves-runner is not installed globally for this Node (no ${tried.join(', ')}). Install it with \`npm install -g @karmaniverous/jeeves-runner\`, or set JEEVES_GLOBAL_ROOT to the global node_modules that holds it, then retry.`,
  );
}
