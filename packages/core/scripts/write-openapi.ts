/**
 * Writes runner-core's `openapi.json` from `RUNNER_CATALOG` and the version in `package.json`. The build runs it before bundling, because `dist` carries the document.
 *
 * @module scripts/write-openapi
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { writeOpenApiDocument } from '@karmaniverous/jeeves/openapi';

import { RUNNER_CATALOG } from '../src/catalog.js';

const file = fileURLToPath(new URL('../openapi.json', import.meta.url));
const { version } = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
) as { version: string };

writeOpenApiDocument(
  RUNNER_CATALOG,
  {
    title: 'jeeves-runner',
    version,
    description:
      'HTTP API of the jeeves-runner service: the routes in its endpoint catalog (RUNNER_CATALOG). The API has no authentication and binds to all interfaces (0.0.0.0) by default: restrict `host` or firewall the port.',
  },
  file,
);
console.log(`Wrote ${file}`);
