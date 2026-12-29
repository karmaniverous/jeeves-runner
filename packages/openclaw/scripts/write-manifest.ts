/**
 * Writes the tool names in `openclaw.plugin.json` from the toolset the plugin registers. The build runs it: OpenClaw offers only the tools the manifest names.
 *
 * @module scripts/write-manifest
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { format, resolveConfig } from 'prettier';

import { createRunnerToolset } from '../src/runnerToolset.js';

const file = fileURLToPath(new URL('../openclaw.plugin.json', import.meta.url));
const manifest = JSON.parse(readFileSync(file, 'utf8')) as Record<
  string,
  unknown
>;
manifest.contracts = { tools: createRunnerToolset('').map((t) => t.name) };

// Formatted as `npm run format` wants it, so a build leaves no difference.
const json = await format(JSON.stringify(manifest, null, 2), {
  ...(await resolveConfig(file)),
  filepath: file,
});
writeFileSync(file, json);
console.log(`Wrote ${file}`);
