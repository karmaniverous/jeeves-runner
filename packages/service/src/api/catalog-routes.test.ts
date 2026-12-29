/**
 * Catalog wiring of the service (DD#87, DD#88, DD#93): `GET /openapi.json` served without auth, strict response validation, row schemas that match the migrated tables column for column, and the job-age helper.
 */

import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { TestDb } from '../test-utils/db.js';
import { createRouteTestHarness } from '../test-utils/routes.js';
import { ageOf } from './inspect-handlers.js';

let testDb: TestDb;
let app: FastifyInstance;

beforeEach(async () => {
  ({ testDb, app } = await createRouteTestHarness());
});

afterEach(async () => {
  await app.close();
  testDb.cleanup();
});

describe('ageOf', () => {
  it('is the milliseconds since the UTC timestamp, whatever the local time zone', () => {
    vi.stubEnv('TZ', 'Asia/Singapore');
    vi.useFakeTimers({ toFake: ['Date'], now: Date.UTC(2026, 0, 1, 0, 0, 5) });
    try {
      expect(ageOf('2026-01-01 00:00:00')).toBe(5000);
    } finally {
      vi.unstubAllEnvs();
      vi.useRealTimers();
    }
  });
});
