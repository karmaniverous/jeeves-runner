/**
 * Tests for `serviceStartCommand`'s default `npm root -g` lookup, with `spawnSync` mocked: npm's output trimmed, a failing or silent npm refused, and a shell only on Windows (npm is a .cmd shim there).
 */

import { spawnSync } from 'node:child_process';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { serviceStartCommand } from './serviceStart.js';

vi.mock('node:child_process', () => ({ spawnSync: vi.fn() }));

const spawn = vi.mocked(spawnSync);

/** Let npm answer `stdout` with `status`. */
const npmAnswers = (status: number, stdout: string) =>
  spawn.mockReturnValue({ status, stdout } as ReturnType<typeof spawnSync>);

describe('npm root -g lookup', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('trims npm output and uses it as the global root', () => {
    vi.stubEnv('JEEVES_GLOBAL_ROOT', '');
    npmAnswers(0, '/npm/global/root\n');

    expect(() => serviceStartCommand('/c.json')).toThrow(
      /no \/npm\/global\/root\//,
    );
  });

  it.each([
    { status: 1, stdout: '/ignored\n' },
    { status: 0, stdout: '  \n' },
  ])('refuses when npm exits $status with $stdout', ({ status, stdout }) => {
    vi.stubEnv('JEEVES_GLOBAL_ROOT', '');
    npmAnswers(status, stdout);

    expect(() => serviceStartCommand('/c.json')).toThrow(
      /Cannot find the global npm root/,
    );
  });

  it.each([
    { platform: 'win32', shell: true },
    { platform: 'linux', shell: false },
  ])('runs npm with shell $shell on $platform', ({ platform, shell }) => {
    vi.stubEnv('JEEVES_GLOBAL_ROOT', '');
    const original = Object.getOwnPropertyDescriptor(process, 'platform');
    Object.defineProperty(process, 'platform', { value: platform });
    npmAnswers(1, '');
    try {
      expect(() => serviceStartCommand('/c.json')).toThrow();
      expect(spawn).toHaveBeenLastCalledWith(
        'npm',
        ['root', '-g'],
        expect.objectContaining({ shell }),
      );
    } finally {
      if (original) Object.defineProperty(process, 'platform', original);
    }
  });
});
