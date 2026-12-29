/**
 * Basic tests for runner lifecycle.
 */

import { pino } from 'pino';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { TestDb } from './test-utils/db.js';
import { createTestDb } from './test-utils/db.js';

let mockBindAddress: string | null = null;

interface CoreModule extends Record<string, unknown> {
  getBindAddress: (name: string) => string;
}

vi.mock('@karmaniverous/jeeves', async (importOriginal) => {
  const actual: CoreModule = await importOriginal();
  return {
    ...actual,
    getBindAddress: vi.fn((name: string) => {
      if (mockBindAddress !== null) return mockBindAddress;
      return actual.getBindAddress(name);
    }),
  };
});

/** Minimal config for tests — all notifications/gateway disabled. */
function testConfig(dbPath: string, port: number) {
  return {
    dbPath,
    port,
    host: '127.0.0.1',
    maxConcurrency: 5,
    reconcileIntervalMs: 0,
    shutdownGraceMs: 1000,
    runRetentionDays: 30,
    stateCleanupIntervalMs: 3600000,
    logging: { level: 'fatal' as const },
    notifications: {
      defaultOnSuccess: null,
      defaultOnFailure: null,
    },
    gatewayUrl: 'http://127.0.0.1:18789',
    runners: {},
  };
}

describe('Runner', () => {
  let testDb: TestDb;

  beforeEach(() => {
    testDb = createTestDb();
    mockBindAddress = null;
  });

  afterEach(() => {
    testDb.cleanup();
  });

  it(
    'should start and stop cleanly',
    {
      meta: {
        harm: 'broken-upgrade',
        catches:
          'A new release passes the compiler and the build but stops with an error when it starts.',
      },
    },
    async () => {
      const runner = (await import('./runner.js')).createRunner(
        testConfig(`${testDb.dbPath}.new`, 18783),
        { logger: pino({ level: 'silent' }) },
      );

      await runner.start();

      // Verify API server is listening
      const response = await fetch('http://127.0.0.1:18783/status');
      expect(response.status).toBe(200);
      const body = (await response.json()) as {
        name: string;
        status: string;
        version: string;
      };
      expect(body.name).toBe('runner');
      expect(body.status).toBe('healthy');
      expect(body.version).toBeDefined();

      await runner.stop();

      // Verify server is stopped (connection should be refused)
      await expect(fetch('http://127.0.0.1:18783/status')).rejects.toThrow();
    },
  );

  it.each([
    { from: 'the platform', bind: '127.0.0.2', host: '0.0.0.0', port: 18784 },
    { from: 'its own config', bind: null, host: '127.0.0.2', port: 18785 },
  ])(
    'listens only on the address set in $from',
    {
      meta: {
        harm: 'access',
        catches:
          'The API, which needs no sign-in, listens on an address other than the configured one.',
      },
    },
    async ({ bind, host, port }) => {
      mockBindAddress = bind;
      const runner = (await import('./runner.js')).createRunner(
        { ...testConfig(testDb.dbPath, port), host },
        { logger: pino({ level: 'silent' }) },
      );

      await runner.start();
      const url = (address: string) =>
        `http://${address}:${String(port)}/status`;

      try {
        expect((await fetch(url('127.0.0.2'))).status).toBe(200);
        await expect(fetch(url('127.0.0.1'))).rejects.toThrow();
      } finally {
        await runner.stop();
      }
    },
  );
});
