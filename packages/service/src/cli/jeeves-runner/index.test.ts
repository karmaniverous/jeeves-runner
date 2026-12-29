/**
 * Tests for CLI commands (actual behavior, not just croner).
 */

import { execSync } from 'node:child_process';
import { unlinkSync, writeFileSync } from 'node:fs';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { TestDb } from '../../test-utils/db.js';
import { createTestDb } from '../../test-utils/db.js';

/**
 * Run the CLI from source via tsx, never from build output (dist/). tsx
 * honours the tsconfig `paths` mapping, so workspace packages resolve to
 * source as well.
 */
const CLI = `"${process.execPath}" --import tsx src/cli/jeeves-runner/index.ts`;

describe('CLI', () => {
  let testDb: TestDb;
  let configPath: string;

  beforeEach(() => {
    testDb = createTestDb();
    configPath = `${testDb.dbPath}.config.json`;
    writeFileSync(
      configPath,
      JSON.stringify({
        dbPath: testDb.dbPath,
        port: 18780,
      }),
    );
  });

  afterEach(() => {
    testDb.cleanup();
    try {
      unlinkSync(configPath);
    } catch {
      // Ignore
    }
  });

  it(
    'should reject invalid overlap policy',
    {
      meta: {
        harm: 'unwanted-run',
        catches:
          'A job added with a mistyped overlap policy runs twice at the same time.',
      },
    },
    () => {
      expect(() => {
        execSync(
          `${CLI} add-job --config "${configPath}" --id test-job --name "Test" --schedule "0 0 * * *" --script "echo test" --overlap queue`,
          { encoding: 'utf-8', stdio: 'pipe' },
        );
      }).toThrow();
    },
  );
});
