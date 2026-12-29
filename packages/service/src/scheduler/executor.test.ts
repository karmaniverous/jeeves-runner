/**
 * Tests for the job executor.
 */

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { executeJob } from './executor.js';

describe('executeJob', () => {
  let testDir: string;

  beforeEach(() => {
    testDir = mkdtempSync(join(tmpdir(), 'jeeves-runner-exec-'));
  });

  afterEach(() => {
    try {
      rmSync(testDir, {
        recursive: true,
        force: true,
        maxRetries: 3,
        retryDelay: 100,
      });
    } catch {
      // Ignore cleanup errors
    }
  });

  it(
    'should capture exit code on failure',
    {
      meta: {
        harm: 'silent-failure',
        catches:
          'A script that exits with an error code is recorded as ok, so nobody is alerted.',
      },
    },
    async () => {
      const script = join(testDir, 'fail.js');
      writeFileSync(
        script,
        'console.error("something broke"); process.exit(1);',
      );

      const result = await executeJob({
        script,
        dbPath: ':memory:',
        jobId: 'test',
        runId: 1,
      });

      expect(result.status).toBe('error');
      expect(result.exitCode).toBe(1);
      expect(result.stderrTail).toContain('something broke');
    },
  );

  it('should parse JR_RESULT lines', async () => {
    const script = join(testDir, 'result.js');
    writeFileSync(
      script,
      'console.log("JR_RESULT:" + JSON.stringify({ tokens: 42 }));',
    );

    const result = await executeJob({
      script,
      dbPath: ':memory:',
      jobId: 'test',
      runId: 1,
    });

    expect(result.status).toBe('ok');
    expect(result.tokens).toBe(42);
  });

  it(
    'jobEnv cannot override JR_* runner vars',
    {
      meta: {
        harm: 'data-loss',
        catches:
          "A job's own env setting replaces JR_DB_PATH, so its script writes to another runner's database.",
      },
    },
    async () => {
      const script = join(testDir, 'jr-override.js');
      writeFileSync(
        script,
        `console.log(JSON.stringify({ JR_DB_PATH: process.env.JR_DB_PATH, JR_JOB_ID: process.env.JR_JOB_ID, JR_RUN_ID: process.env.JR_RUN_ID, CUSTOM_VAR: process.env.CUSTOM_VAR }));`,
      );

      const result = await executeJob({
        script,
        dbPath: '/real/path.db',
        jobId: 'real-job',
        runId: 42,
        jobEnv: {
          JR_DB_PATH: '/wrong/path.db',
          JR_JOB_ID: 'wrong-job',
          CUSTOM_VAR: 'value',
        },
        jobArgs: ['--live', '--verbose'],
      });

      expect(result.status).toBe('ok');
      const parsed = JSON.parse(result.stdoutTail) as Record<string, string>;
      // JR_* vars from runner must win
      expect(parsed.JR_DB_PATH).toBe('/real/path.db');
      expect(parsed.JR_JOB_ID).toBe('real-job');
      expect(parsed.JR_RUN_ID).toBe('42');
      // jobEnv custom var should still come through
      expect(parsed.CUSTOM_VAR).toBe('value');
    },
  );

  it(
    'should append jobArgs after script path',
    {
      meta: {
        harm: 'silent-failure',
        catches:
          'A job runs without its arguments, so it does something other than it was set up to do.',
      },
    },
    async () => {
      const script = join(testDir, 'jobargs.js');
      writeFileSync(
        script,
        `console.log(JSON.stringify(process.argv.slice(2)));`,
      );

      const result = await executeJob({
        script,
        dbPath: ':memory:',
        jobId: 'test',
        runId: 1,
        jobArgs: ['--customer', 'veterancrowd', '--live'],
      });

      expect(result.status).toBe('ok');
      const parsed = JSON.parse(result.stdoutTail) as string[];
      expect(parsed).toEqual(['--customer', 'veterancrowd', '--live']);
    },
  );

  it('should timeout long-running scripts', async () => {
    const script = join(testDir, 'slow.js');
    writeFileSync(script, 'setTimeout(() => { console.log("done"); }, 30000);');

    const result = await executeJob({
      script,
      dbPath: ':memory:',
      jobId: 'test',
      runId: 1,
      timeoutMs: 500,
    });

    expect(result.status).toBe('timeout');
    expect(result.error).toContain('timed out');
  });
});
