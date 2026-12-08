/**
 * Tests for the service start command `runner_service install` registers: absolute node and CLI paths, the global root from `JEEVES_GLOBAL_ROOT` or `npm root -g`, and clear errors instead of a service that can't start.
 */

import { execSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { descriptor } from './descriptor.js';
import {
  SERVICE_CLI,
  serviceStartCommand,
  type ServiceStartDeps,
} from './serviceStart.js';

const NODE = '/opt/node/bin/node';
const CONFIG = '/etc/jeeves/jeeves-runner/config.json';
const cliUnder = (root: string) =>
  join(root, '@karmaniverous', 'jeeves-runner', SERVICE_CLI);

/** Deps with the service installed under `installedRoot`. */
function deps(
  over: Partial<ServiceStartDeps> & { installedRoot?: string } = {},
): ServiceStartDeps & { npmRootGlobal: ReturnType<typeof vi.fn> } {
  const installedRoot = over.installedRoot ?? '/usr/lib/node_modules';
  return {
    env: {},
    execPath: NODE,
    exists: (p) => p === cliUnder(installedRoot),
    ...over,
    npmRootGlobal: vi.fn(over.npmRootGlobal ?? (() => '/usr/lib/node_modules')),
  };
}

describe('serviceStartCommand', () => {
  it('runs the globally installed CLI with absolute node, as the service descriptor does', () => {
    expect(serviceStartCommand(CONFIG, deps())).toEqual([
      NODE,
      cliUnder('/usr/lib/node_modules'),
      'start',
      '--config',
      CONFIG,
    ]);
  });

  it('uses JEEVES_GLOBAL_ROOT when set, without spawning npm', () => {
    const d = deps({
      env: { JEEVES_GLOBAL_ROOT: ' /custom/root ' },
      installedRoot: '/custom/root',
    });

    expect(serviceStartCommand(CONFIG, d)[1]).toBe(cliUnder('/custom/root'));
    expect(d.npmRootGlobal).not.toHaveBeenCalled();
  });

  it('falls back to npm root -g when JEEVES_GLOBAL_ROOT is blank', () => {
    const d = deps({ env: { JEEVES_GLOBAL_ROOT: '  ' } });

    expect(serviceStartCommand(CONFIG, d)[1]).toBe(
      cliUnder('/usr/lib/node_modules'),
    );
    expect(d.npmRootGlobal).toHaveBeenCalledOnce();
  });

  it('refuses when the global root cannot be found', () => {
    expect(() =>
      serviceStartCommand(CONFIG, deps({ npmRootGlobal: () => undefined })),
    ).toThrow(/Cannot find the global npm root: set JEEVES_GLOBAL_ROOT/);
  });

  it('refuses when the service is not installed under the root', () => {
    expect(() =>
      serviceStartCommand(CONFIG, deps({ installedRoot: '/elsewhere' })),
    ).toThrow(
      `@karmaniverous/jeeves-runner is not installed globally (no ${cliUnder('/usr/lib/node_modules')})`,
    );
  });
});

describe('descriptor.startCommand (real file system and npm)', () => {
  it('builds the command for a service installed under JEEVES_GLOBAL_ROOT', () => {
    const root = mkdtempSync(join(tmpdir(), 'jr-global-'));
    const cli = cliUnder(root);
    mkdirSync(dirname(cli), { recursive: true });
    writeFileSync(cli, '');
    vi.stubEnv('JEEVES_GLOBAL_ROOT', root);
    try {
      expect(descriptor.startCommand(CONFIG)).toEqual([
        process.execPath,
        cli,
        'start',
        '--config',
        CONFIG,
      ]);
    } finally {
      vi.unstubAllEnvs();
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('asks npm for the global root when JEEVES_GLOBAL_ROOT is unset', () => {
    const npmRoot = execSync('npm root -g', { encoding: 'utf8' }).trim();
    const cli = cliUnder(npmRoot);
    vi.stubEnv('JEEVES_GLOBAL_ROOT', '');
    try {
      // The CLI path if the service is installed globally here, else the
      // refusal naming that path: either way the path is npm's.
      const outcome = (() => {
        try {
          return descriptor.startCommand(CONFIG)[1];
        } catch (error) {
          return String(error);
        }
      })();
      expect(outcome).toContain(cli);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
