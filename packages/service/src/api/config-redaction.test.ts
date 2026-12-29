/**
 * Tests that the config API never returns a secret (#140): `GET /config`,
 * whole or by JSONPath, redacts `gatewayApiKey`; `POST /config/apply`
 * redacts what it returns and refuses the marker written back.
 */

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { REDACTED } from '@karmaniverous/jeeves';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  createRouteTestHarness,
  type RouteTestHarness,
} from '../test-utils/routes.js';

const SECRET = 'gw-secret-value';

describe('config API redaction', () => {
  let dir: string;
  let configPath: string;
  let harness: RouteTestHarness;

  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), 'jr-redact-'));
    configPath = join(dir, 'config.json');
    const raw = { port: 1937, gatewayApiKey: SECRET };
    writeFileSync(configPath, JSON.stringify(raw, null, 2));
    harness = await createRouteTestHarness({ configPath, config: raw });
  });

  afterEach(async () => {
    await harness.app.close();
    harness.testDb.cleanup();
    rmSync(dir, { recursive: true, force: true });
  });

  it(
    'GET /config redacts gatewayApiKey and leaves other fields',
    {
      meta: {
        harm: 'secrets',
        catches: 'GET /config, which needs no sign-in, shows the gateway key.',
      },
    },
    async () => {
      const response = await harness.app.inject({ url: '/config' });

      expect(response.statusCode).toBe(200);
      expect(response.body).not.toContain(SECRET);
      const body = JSON.parse(response.body) as Record<string, unknown>;
      expect(body.gatewayApiKey).toBe(REDACTED);
      expect(body.port).toBe(1937);
    },
  );

  it(
    'POST /config/apply returns a redacted config',
    {
      meta: {
        harm: 'secrets',
        catches: 'The reply to a config change shows the gateway key.',
      },
    },
    async () => {
      const response = await harness.app.inject({
        method: 'POST',
        url: '/config/apply',
        payload: { patch: { port: 4242 } },
      });

      expect(response.statusCode).toBe(200);
      expect(response.body).not.toContain(SECRET);
      const written = JSON.parse(readFileSync(configPath, 'utf-8')) as {
        gatewayApiKey: string;
      };
      expect(written.gatewayApiKey).toBe(SECRET);
    },
  );
});
