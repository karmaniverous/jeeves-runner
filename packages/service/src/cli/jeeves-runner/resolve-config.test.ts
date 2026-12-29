/** Which config file a CLI command uses: `-c` first, and a refusal when there is none (#122). */

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfigNotFoundError, resolveRunnerConfig } from './resolve-config.js';

describe('resolveRunnerConfig', () => {
  let root: string;
  let cwd: string;

  /** Write a runner config at `{configRoot}/jeeves-runner/config.json`. */
  function writeStandardConfig(configRoot: string, dbPath: string): string {
    const dir = join(configRoot, 'jeeves-runner');
    mkdirSync(dir, { recursive: true });
    const path = join(dir, 'config.json');
    writeFileSync(path, JSON.stringify({ dbPath }));
    return path;
  }

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'resolve-config-'));
    cwd = process.cwd();
    vi.stubEnv('JEEVES_CONFIG_ROOT', undefined);
    vi.stubEnv('JEEVES_WORKSPACE', undefined);
  });

  afterEach(() => {
    process.chdir(cwd);
    vi.unstubAllEnvs();
    rmSync(root, { recursive: true, force: true });
  });

  it(
    'lets -c win over a config at the standard location',
    {
      meta: {
        harm: 'data-loss',
        catches:
          'A command given another config file changes the standard database instead.',
      },
    },
    () => {
      const configRoot = join(root, 'cfg');
      writeStandardConfig(configRoot, join(root, 'standard.sqlite'));
      const explicit = join(root, 'explicit.json');
      writeFileSync(explicit, JSON.stringify({ dbPath: 'explicit.sqlite' }));

      const resolved = resolveRunnerConfig({ config: explicit, configRoot });

      expect(resolved.configPath).toBe(explicit);
      // A relative dbPath still resolves against the cwd (§5 Backlog).
      expect(resolved.dbPath).toBe(resolve('explicit.sqlite'));
    },
  );

  it(
    'refuses when there is no config',
    {
      meta: {
        harm: 'silent-failure',
        catches:
          'A command that finds no config writes to a new, empty database and reports success.',
      },
    },
    () => {
      expect(() => resolveRunnerConfig({ configRoot: root })).toThrow(
        ConfigNotFoundError,
      );
    },
  );
});
