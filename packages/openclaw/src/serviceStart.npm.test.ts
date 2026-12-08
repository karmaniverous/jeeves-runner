/**
 * Tests for the `npm root -g` lookup with `spawnSync` mocked: npm's output trimmed; a failing, missing (`status: null`) or silent npm gives no root; on Windows one command string through a shell (npm is a .cmd shim; no DEP0190), elsewhere no shell; always hidden and time-limited.
 *
 * @module serviceStart.npm.test
 */

import { spawnSync } from 'node:child_process';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { NPM_ROOT_TIMEOUT_MS, npmRootGlobal } from './serviceStart.js';

vi.mock('node:child_process', () => ({ spawnSync: vi.fn() }));

const spawn = vi.mocked(spawnSync);

/** Let npm answer `stdout` with `status`. */
const npmAnswers = (status: number | null, stdout: string | undefined) =>
  spawn.mockReturnValue({ status, stdout } as ReturnType<typeof spawnSync>);

/** Run `fn` with `process.platform` set to `platform`. */
function onPlatform<T>(platform: NodeJS.Platform, fn: () => T): T {
  const original = Object.getOwnPropertyDescriptor(process, 'platform');
  Object.defineProperty(process, 'platform', { value: platform });
  try {
    return fn();
  } finally {
    if (original) Object.defineProperty(process, 'platform', original);
  }
}

describe('npmRootGlobal', () => {
  afterEach(() => {
    spawn.mockReset();
  });

  it('returns npm output, trimmed', () => {
    npmAnswers(0, '/npm/global/root\n');

    expect(npmRootGlobal()).toBe('/npm/global/root');
  });

  it.each([
    { status: 1, stdout: '/ignored\n' },
    // A missing npm (ENOENT): spawnSync's real shape on Node 24.
    { status: null, stdout: undefined },
    { status: 0, stdout: '  \n' },
  ])(
    'gives no root when npm exits $status with "$stdout"',
    ({ status, stdout }) => {
      npmAnswers(status, stdout);

      expect(npmRootGlobal()).toBeUndefined();
    },
  );

  it('runs one command string through a shell on win32', () => {
    npmAnswers(0, 'C:\\npm\\node_modules\n');

    onPlatform('win32', npmRootGlobal);

    expect(spawn).toHaveBeenCalledExactlyOnceWith('npm root -g', {
      encoding: 'utf8',
      timeout: NPM_ROOT_TIMEOUT_MS,
      windowsHide: true,
      shell: true,
    });
  });

  it('runs npm with args and no shell elsewhere', () => {
    npmAnswers(0, '/npm\n');

    onPlatform('linux', npmRootGlobal);

    expect(spawn).toHaveBeenCalledExactlyOnceWith('npm', ['root', '-g'], {
      encoding: 'utf8',
      timeout: NPM_ROOT_TIMEOUT_MS,
      windowsHide: true,
    });
  });
});
