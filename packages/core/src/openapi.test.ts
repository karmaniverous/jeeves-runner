/**
 * @module openapi.test
 * The committed OpenAPI document (DD#93): in step with `RUNNER_CATALOG` (drift), a valid OpenAPI 3.1 document with one operation per entry and no security, carrying the core version, exported and rebuilt on release; and core stays free of Fastify.
 */

import { readFileSync } from 'node:fs';

import { checkOpenApiDrift } from '@karmaniverous/jeeves/openapi';
import { describe, expect, it } from 'vitest';

import releaseConfig from '../.release-it.js';
import { OPENAPI_FILE, openApiInfo } from '../scripts/openapiInfo.js';
import { RUNNER_CATALOG } from './catalog.js';

const pkg = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
) as {
  version: string;
  dependencies?: Record<string, string>;
  scripts: Record<string, string>;
};

describe('openapi.json', () => {
  it('matches RUNNER_CATALOG (run `npm run openapi` after changing the catalog)', () => {
    const result = checkOpenApiDrift(
      RUNNER_CATALOG,
      openApiInfo(),
      OPENAPI_FILE,
    );
    expect(result.diff).toBeUndefined();
    expect(result.ok).toBe(true);
  });
});

describe('package.json', () => {
  it('regenerates openapi.json after each release bump, then rebuilds', async () => {
    expect(pkg.scripts.openapi).toBe('tsx scripts/write-openapi.ts');
    const { hooks: all } = await releaseConfig;
    const hooks = all?.['after:bump'] as string[];
    // dist inlines the document, so it must be rebuilt after regeneration
    // or the published RUNNER_OPENAPI_DOCUMENT carries the old version.
    // The shared preset writes the build step, and may pass npm options in it.
    const openapi = hooks.indexOf('npm run openapi');
    const build = hooks.findIndex((hook) => /^npm run (.* )?build$/.test(hook));
    expect(openapi).toBeGreaterThanOrEqual(0);
    expect(build).toBeGreaterThan(openapi);
  });

  it('keeps runner-core free of Fastify and zod-openapi at runtime', () => {
    expect(Object.keys(pkg.dependencies ?? {})).not.toContain('fastify');
    expect(Object.keys(pkg.dependencies ?? {})).not.toContain('zod-openapi');
  });
});
