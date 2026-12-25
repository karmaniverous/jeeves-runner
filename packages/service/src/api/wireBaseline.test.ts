/**
 * @module api/wireBaseline.test
 * Wire freeze (DD#87, DD#96): every scenario in `test/wire/scenarios` is replayed through the real server and must match, byte for byte, the reviewed 0.14.0-1 expectations (`test/wire/wire-0.14.0-1.json`). Every runner error code must be recorded, with core's status.
 */

import { readFileSync } from 'node:fs';

import { RUNNER_ERROR_STATUS } from '@karmaniverous/jeeves-runner-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { WIRE_SCENARIOS } from '../test/wire/scenarios.js';
import { startWireApp, type WireApp } from '../test/wire/wireApp.js';
import { runScenario } from '../test/wire/wireRun.js';
import type { WireRecord } from '../test/wire/wireTypes.js';

/** What 0.14.0-1 sends (reviewed), by scenario name. */
const recordings = JSON.parse(
  readFileSync(
    new URL('../test/wire/wire-0.14.0-1.json', import.meta.url),
    'utf8',
  ),
) as Record<string, WireRecord>;

const names = WIRE_SCENARIOS.map((s) => s.name).sort();

let wire: WireApp;

beforeAll(async () => {
  wire = await startWireApp();
});

afterAll(async () => {
  await wire.close();
});

describe('routes send the 0.14.0-1 wire', () => {
  it('has a record for every scenario and no stale ones', () => {
    expect(Object.keys(recordings).sort()).toEqual(names);
  });

  it.each(WIRE_SCENARIOS.map((s) => [s.name, s] as const))(
    '%s',
    async (name, scenario) => {
      expect(await runScenario(wire, scenario)).toEqual(recordings[name]);
    },
  );
});

describe('recorded runner errors', () => {
  it("covers every runner code, each with core's status", () => {
    const recorded = Object.values(recordings).flatMap(({ status, body }) => {
      const code = /"code":"(RUNNER_\w+)"/.exec(body)?.[1];
      return code === undefined ? [] : [`${code} ${String(status)}`];
    });
    expect(new Set(recorded)).toEqual(
      new Set(
        Object.entries(RUNNER_ERROR_STATUS).map(
          ([code, status]) => `${code} ${String(status)}`,
        ),
      ),
    );
  });
});
