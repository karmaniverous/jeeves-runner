/**
 * Writes the tool names and skill paths in `openclaw.plugin.json` from what the plugin registers and from `skills/`. The build runs it: OpenClaw offers only what the manifest names.
 *
 * @module scripts/write-manifest
 */

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { format, resolveConfig } from 'prettier';

import register from '../src/index.js';

const file = fileURLToPath(new URL('../openclaw.plugin.json', import.meta.url));
const manifest = JSON.parse(readFileSync(file, 'utf8')) as Record<
  string,
  unknown
>;

const tools: string[] = [];
register({
  // It warns that configRoot is unset, which doesn't matter here.
  logger: { warn: () => undefined },
  registerTool: (tool) => {
    tools.push(tool.name);
  },
});
manifest.contracts = { tools };
manifest.skills = readdirSync(new URL('../skills', import.meta.url), {
  withFileTypes: true,
})
  .filter((entry) => entry.isDirectory())
  .map((entry) => `dist/skills/${entry.name}`)
  .sort();

// Formatted as `npm run format` wants it, so a build leaves no difference.
const json = await format(JSON.stringify(manifest, null, 2), {
  ...(await resolveConfig(file)),
  filepath: file,
});
writeFileSync(file, json);
console.log(`Wrote ${file}`);
