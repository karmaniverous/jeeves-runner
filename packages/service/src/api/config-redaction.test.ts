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

  it('GET /config redacts gatewayApiKey and leaves other fields', async () => {
    const response = await harness.app.inject({ url: '/config' });

    expect(response.statusCode).toBe(200);
    expect(response.body).not.toContain(SECRET);
    const body = JSON.parse(response.body) as Record<string, unknown>;
    expect(body.gatewayApiKey).toBe(REDACTED);
    expect(body.port).toBe(1937);
  });

  it.each(['$.gatewayApiKey', '$..gatewayApiKey', '$.*'])(
    'GET /config?path=%s does not reach the secret',
    async (path) => {
      const response = await harness.app.inject({
        url: `/config?path=${encodeURIComponent(path)}`,
      });

      expect(response.statusCode).toBe(200);
      expect(response.body).not.toContain(SECRET);
    },
  );

  it('POST /config/apply returns a redacted config', async () => {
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
  });

  /** The redacted-write refusal, and the file left untouched. */
  const REFUSED = {
    status: 400,
    code: 'JEEVES_CONFIG_REDACTED_WRITE',
    unchanged: true,
  };

  it('POST /config/apply refuses the marker written back at a secret (merge patch)', async () => {
    expect(await apply({ patch: { gatewayApiKey: REDACTED } })).toEqual(
      REFUSED,
    );
  });

  it('POST /config/apply refuses a GET, edit, replace: true round trip', async () => {
    const got = await harness.app.inject({ url: '/config' });
    const config = JSON.parse(got.body) as Record<string, unknown>;
    expect(config.gatewayApiKey).toBe(REDACTED);

    expect(
      await apply({ patch: { ...config, port: 4242 }, replace: true }),
    ).toEqual(REFUSED);
  });

  /** Apply a payload: its status and code, and whether the file is unchanged. */
  async function apply(payload: Record<string, unknown>) {
    const before = readFileSync(configPath, 'utf-8');
    const response = await harness.app.inject({
      method: 'POST',
      url: '/config/apply',
      payload,
    });
    return {
      status: response.statusCode,
      code: (JSON.parse(response.body) as { code?: string }).code,
      unchanged: readFileSync(configPath, 'utf-8') === before,
    };
  }
});
