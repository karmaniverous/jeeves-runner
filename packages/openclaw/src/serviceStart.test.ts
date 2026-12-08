/**
 * Tests for the service start command `runner_service install` registers: absolute node and CLI paths, global roots tried as jeeves tries them (`JEEVES_GLOBAL_ROOT` alone, else the Node prefix, then `npm root -g`), and a refusal naming the roots tried instead of a service that can't start.
 *
 * @module serviceStart.test
 */

import { execSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix, win32 } from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { descriptor } from './descriptor.js';
import {
  nodePrefixRoot,
  serviceStartCommand,
  type ServiceStartDeps,
} from './serviceStart.js';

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

describe('nodePrefixRoot', () => {
  it.each([
    {
      platform: 'linux',
      execPath: '/opt/node/bin/node',
      root: '/opt/node/lib/node_modules',
    },
    {
      platform: 'darwin',
      execPath: '/usr/local/bin/node',
      root: '/usr/local/lib/node_modules',
    },
    {
      platform: 'win32',
      execPath: 'C:\\nodejs\\node.exe',
      root: 'C:\\nodejs\\node_modules',
    },
  ] as const)('$platform: $root', ({ platform, execPath, root }) => {
    expect(nodePrefixRoot(execPath, platform)).toBe(root);
  });
});

describe('serviceStartCommand', () => {
  it("runs the Node prefix's CLI with absolute node, without spawning npm", () => {
    const d = deps(['/opt/node/lib/node_modules']);

    expect(serviceStartCommand(CONFIG, d)).toEqual([
      '/opt/node/bin/node',
      cliUnder('/opt/node/lib/node_modules'),
      'start',
      '--config',
      CONFIG,
    ]);
    expect(d.npmRootGlobal).not.toHaveBeenCalled();
  });

  it('falls back to npm root -g when the Node prefix does not hold the service', () => {
    const d = deps(['/npm/root']);

    expect(serviceStartCommand(CONFIG, d)[1]).toBe(cliUnder('/npm/root'));
    expect(d.npmRootGlobal).toHaveBeenCalledOnce();
  });

  it('uses JEEVES_GLOBAL_ROOT alone when set: no prefix, no npm', () => {
    const d = deps(['/opt/node/lib/node_modules', '/npm/root'], {
      env: { JEEVES_GLOBAL_ROOT: '/custom/root' },
    });

    expect(() => serviceStartCommand(CONFIG, d)).toThrow(
      `(no ${cliUnder('/custom/root')})`,
    );
    expect(d.npmRootGlobal).not.toHaveBeenCalled();
  });

  it('makes a relative JEEVES_GLOBAL_ROOT absolute', () => {
    const root = posix.resolve('rel/root');
    const d = deps([root], { env: { JEEVES_GLOBAL_ROOT: 'rel/root' } });

    expect(serviceStartCommand(CONFIG, d)[1]).toBe(cliUnder(root));
  });

  it('treats an empty JEEVES_GLOBAL_ROOT as unset, as jeeves does', () => {
    const d = deps(['/npm/root'], { env: { JEEVES_GLOBAL_ROOT: '' } });

    expect(serviceStartCommand(CONFIG, d)[1]).toBe(cliUnder('/npm/root'));
  });

  it('builds Windows paths on win32', () => {
    const root = 'C:\\nodejs\\node_modules';
    const d = deps([], {
      execPath: 'C:\\nodejs\\node.exe',
      platform: 'win32',
      exists: (p) => p === cliUnder(root, win32),
    });

    expect(serviceStartCommand('C:\\cfg\\config.json', d)).toEqual([
      'C:\\nodejs\\node.exe',
      cliUnder(root, win32),
      'start',
      '--config',
      'C:\\cfg\\config.json',
    ]);
  });

  it('refuses, naming every root tried, when none holds the service', () => {
    expect(() => serviceStartCommand(CONFIG, deps([]))).toThrow(
      `@karmaniverous/jeeves-runner is not installed globally for this Node (no ${cliUnder('/opt/node/lib/node_modules')}, ${cliUnder('/npm/root')}). Install it with \`npm install -g @karmaniverous/jeeves-runner\`, or set JEEVES_GLOBAL_ROOT`,
    );
  });

  it('takes a whitespace-only JEEVES_GLOBAL_ROOT as the setting, as jeeves does', () => {
    const d = deps(['/opt/node/lib/node_modules'], {
      env: { JEEVES_GLOBAL_ROOT: '  ' },
    });

    expect(() => serviceStartCommand(CONFIG, d)).toThrow(
      `(no ${cliUnder(posix.resolve('  '))}).`,
    );
    expect(d.npmRootGlobal).not.toHaveBeenCalled();
  });

  it('tries a root once when npm names the Node prefix (a standard install)', () => {
    const prefix = '/opt/node/lib/node_modules';
    const d = deps([], { npmRootGlobal: () => `${prefix}/` });

    expect(() => serviceStartCommand(CONFIG, d)).toThrow(
      `(no ${cliUnder(prefix)}).`,
    );
    expect(d.npmRootGlobal).toHaveBeenCalledOnce();
  });

  it("makes npm's answer absolute", () => {
    const d = deps([posix.resolve('rel/npm')], {
      npmRootGlobal: () => 'rel/npm',
    });

    expect(serviceStartCommand(CONFIG, d)[1]).toBe(
      cliUnder(posix.resolve('rel/npm')),
    );
  });

  it('refuses with only the prefix tried when npm gives no root', () => {
    expect(() =>
      serviceStartCommand(CONFIG, deps([], { npmRootGlobal: () => undefined })),
    ).toThrow(`(no ${cliUnder('/opt/node/lib/node_modules')})`);
  });
});

describe('descriptor.startCommand (real file system and npm)', () => {
  it('builds the command for a service installed under JEEVES_GLOBAL_ROOT', () => {
    const root = mkdtempSync(join(tmpdir(), 'jr-global-'));
    const cli = join(root, ...CLI);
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

  it("looks in this Node's prefix and npm's root when JEEVES_GLOBAL_ROOT is unset", () => {
    const npmRoot = execSync('npm root -g', { encoding: 'utf8' }).trim();
    const prefix = join(
      nodePrefixRoot(process.execPath, process.platform),
      ...CLI,
    );
    vi.stubEnv('JEEVES_GLOBAL_ROOT', '');
    try {
      // A CLI path from one of the two if the service is installed
      // globally here; else the refusal naming what was tried.
      const outcome = (() => {
        try {
          return descriptor.startCommand(CONFIG)[1];
        } catch (error) {
          return String(error);
        }
      })();
      expect(
        [prefix, join(npmRoot, ...CLI)].some((p) => outcome.includes(p)),
      ).toBe(true);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
