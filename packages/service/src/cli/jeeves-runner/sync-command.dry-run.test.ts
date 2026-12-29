/**
 * `sync-jobs --dry-run` opens the database read-only (DD#82, #123): it never
 * creates the file or its directory, never migrates, and leaves an existing
 * database byte-identical, sidecars included.
 */

import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type Mock,
  vi,
} from 'vitest';

import { closeConnection } from '../../db/connection.js';
import { openTestDb } from '../../test-utils/db.js';
import { runSyncCommand, type SyncOutput } from './sync-command.js';

const entry = { id: 'a', manifest: { name: 'Job a', schedule: '0 * * * *' } };

describe('sync-jobs --dry-run', () => {
  let root: string;
  let out: {
    log: Mock<SyncOutput['log']>;
    warn: Mock<SyncOutput['warn']>;
    error: Mock<SyncOutput['error']>;
    info: Mock<SyncOutput['info']>;
  };

  /** Dry-run against a config whose dbPath is `dbPath`. */
  function dryRun(dbPath: string): number {
    const config = join(root, 'config.json');
    writeFileSync(config, JSON.stringify({ dbPath }));
    return runSyncCommand(
      { config, scriptsDir: 's', dryRun: true },
      { out, listRunner: () => JSON.stringify([entry]) },
    );
  }

  /** Directory listing and main-file bytes, to compare before and after. */
  const snapshot = (dbPath: string) => ({
    files: readdirSync(root).sort(),
    bytes: readFileSync(dbPath),
  });

  beforeEach(() => {
    // Space, '#' and '%' check the file: URI used for the immutable open.
    root = mkdtempSync(join(tmpdir(), 'dry run #%20 '));
    out = {
      log: vi.fn<SyncOutput['log']>(),
      warn: vi.fn<SyncOutput['warn']>(),
      error: vi.fn<SyncOutput['error']>(),
      info: vi.fn<SyncOutput['info']>(),
    };
  });

  afterEach(() => {
    rmSync(root, {
      recursive: true,
      force: true,
      maxRetries: 3,
      retryDelay: 100,
    });
  });

  it(
    'reads through the WAL of a live connection without changing any file',
    {
      meta: {
        harm: 'data-loss',
        catches:
          'sync-jobs --dry-run changes the database of the running service.',
      },
    },
    () => {
      const dbPath = join(root, 'runner.sqlite');
      const live = openTestDb(dbPath);
      live
        .prepare(
          "INSERT INTO jobs (id, name, schedule, script) VALUES ('a', 'Job a', '0 * * * *', 'x')",
        )
        .run();
      const before = snapshot(dbPath);
      const wal = readFileSync(`${dbPath}-wal`);

      try {
        expect(dryRun(dbPath)).toBe(0);
      } finally {
        // Compare before the live connection closes (closing checkpoints).
        const after = snapshot(dbPath);
        expect(after.files).toEqual(['config.json', ...before.files]);
        expect(after.bytes.equals(before.bytes)).toBe(true);
        expect(readFileSync(`${dbPath}-wal`).equals(wal)).toBe(true);
        closeConnection(live);
      }
      // The job committed by the live connection is seen: not an insert.
      expect(out.log).not.toHaveBeenCalledWith(
        expect.stringContaining('  + a'),
      );
    },
  );
});
