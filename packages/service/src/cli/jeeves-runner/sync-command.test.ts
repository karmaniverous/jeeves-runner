/**
 * In-process tests for the `sync-jobs` command: source selection, flag
 * conflicts, exit codes and the end-to-end jeeves-scripts path.
 */

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type Mock,
  vi,
} from 'vitest';

import { createTestDb, type TestDb } from '../../test-utils/db.js';
import { runSyncCommand, type SyncOutput } from './sync-command.js';

/** One `list --json` entry. */
const entry = (id: string, schedule = '*/5 * * * *') => ({
  id,
  manifest: { name: `Job ${id}`, schedule },
});

describe('runSyncCommand', () => {
  let testDb: TestDb;
  let root: string;
  let out: {
    log: Mock<SyncOutput['log']>;
    warn: Mock<SyncOutput['warn']>;
    error: Mock<SyncOutput['error']>;
    info: Mock<SyncOutput['info']>;
  };

  /** Write a runner config next to the test DB; return its path. */
  function writeConfig(extra: Record<string, unknown> = {}): string {
    const path = join(root, 'runner.config.json');
    writeFileSync(path, JSON.stringify({ dbPath: testDb.dbPath, ...extra }));
    return path;
  }

  /** Ids of registered jobs. */
  const jobIds = () =>
    (
      testDb.db.prepare('SELECT id FROM jobs ORDER BY id').all() as {
        id: string;
      }[]
    ).map((r) => r.id);

  /** Run with an in-memory list for whichever scripts dir is selected. */
  function run(
    options: Parameters<typeof runSyncCommand>[0],
    list: unknown[] = [entry('a')],
    seenDirs: string[] = [],
  ): number {
    return runSyncCommand(options, {
      out: out,
      listRunner: (dir) => {
        seenDirs.push(dir);
        return JSON.stringify(list);
      },
    });
  }

  beforeEach(() => {
    testDb = createTestDb();
    root = dirname(testDb.dbPath);
    out = {
      log: vi.fn<SyncOutput['log']>(),
      warn: vi.fn<SyncOutput['warn']>(),
      error: vi.fn<SyncOutput['error']>(),
      info: vi.fn<SyncOutput['info']>(),
    };
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it(
    'exits 1 when an entry is skipped for an error, still writing the rest',
    {
      meta: {
        harm: 'silent-failure',
        catches:
          'A sync that left a job out ends with exit code 0, so the deployment that ran it carries on.',
      },
    },
    () => {
      const code = run({ config: writeConfig(), scriptsDir: 's' }, [
        entry('good'),
        entry('bad', 'not a schedule'),
      ]);

      expect(code).toBe(1);
      expect(jobIds()).toEqual(['good']);
    },
  );
});
