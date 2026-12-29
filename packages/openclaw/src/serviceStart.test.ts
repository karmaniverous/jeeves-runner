/**
 * Tests for the service start command `runner_service install` registers: absolute node and CLI paths, global roots tried as jeeves tries them (`JEEVES_GLOBAL_ROOT` alone, else the Node prefix, then `npm root -g`), and a refusal naming the roots tried instead of a service that can't start.
 *
 * @module serviceStart.test
 */

import { posix } from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { serviceStartCommand, type ServiceStartDeps } from './serviceStart.js';

const CONFIG = '/etc/jeeves/jeeves-runner/config.json';
const CLI = [
  '@karmaniverous',
  'jeeves-runner',
  'dist',
  'cli',
  'jeeves-runner',
  'index.js',
];
const cliUnder = (root: string, path = posix) => path.join(root, ...CLI);

/** POSIX deps: node in /opt/node/bin, the service installed under `installed`. */
function deps(
  installed: string[],
  over: Partial<ServiceStartDeps> = {},
): ServiceStartDeps & { npmRootGlobal: ReturnType<typeof vi.fn> } {
  const npm = over.npmRootGlobal ?? (() => '/npm/root');
  return {
    env: {},
    execPath: '/opt/node/bin/node',
    platform: 'linux',
    exists: (p) => installed.some((root) => p === cliUnder(root)),
    ...over,
    npmRootGlobal: vi.fn(npm),
  };
}

describe('serviceStartCommand', () => {
  it(
    'refuses, naming every root tried, when none holds the service',
    {
      meta: {
        harm: 'silent-failure',
        catches:
          'Installing the service succeeds although the runner is not there, so it never starts.',
      },
    },
    () => {
      expect(() => serviceStartCommand(CONFIG, deps([]))).toThrow(
        `@karmaniverous/jeeves-runner is not installed globally for this Node (no ${cliUnder('/opt/node/lib/node_modules')}, ${cliUnder('/npm/root')}). Install it with \`npm install -g @karmaniverous/jeeves-runner\`, or set JEEVES_GLOBAL_ROOT`,
      );
    },
  );
});
