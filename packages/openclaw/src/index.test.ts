/**
 * Registration tests against the real core: registration never requires
 * `configRoot`; only tools that read it report a clear error until it
 * resolves, and HTTP-only tools keep working without it.
 *
 * @module index.test
 */

import { readFileSync } from 'node:fs';

import { type PluginApi, type ToolDescriptor } from '@karmaniverous/jeeves';
import { describe, expect, it, vi } from 'vitest';

import { PLUGIN_ID } from './constants.js';
import register from './index.js';

interface Harness {
  api: PluginApi;
  tools: Map<string, ToolDescriptor>;
  warn: ReturnType<typeof vi.fn>;
}

function harness(config?: Record<string, unknown>): Harness {
  const tools = new Map<string, ToolDescriptor>();
  const warn = vi.fn();
  const api: PluginApi = {
    ...(config
      ? { config: { plugins: { entries: { [PLUGIN_ID]: { config } } } } }
      : {}),
    logger: { warn },
    registerTool(tool) {
      tools.set(tool.name, tool);
    },
  };
  return { api, tools, warn };
}

describe('openclaw.plugin.json', () => {
  const manifest = JSON.parse(
    readFileSync(new URL('../openclaw.plugin.json', import.meta.url), 'utf-8'),
  ) as {
    configSchema: { properties: Record<string, Record<string, unknown>> };
    contracts: { tools: string[] };
  };

  it('declares exactly the tools register() registers (#134 names)', () => {
    const { api, tools } = harness();
    register(api);
    expect([...manifest.contracts.tools].sort()).toEqual(
      [...tools.keys()].sort(),
    );
  });
});
