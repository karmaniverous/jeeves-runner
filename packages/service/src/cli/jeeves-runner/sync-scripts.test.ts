import { describe, expect, it } from 'vitest';

import { entry, row, useScriptsSync } from '../../test-utils/scripts-sync.js';

describe('syncJobsFromScriptsDir', () => {
  const h = useScriptsSync();

  it(
    'applies manifest enabled only when adding (#103)',
    {
      meta: {
        harm: 'unwanted-run',
        catches:
          'A sync switches on a new job its manifest has switched off, or changes what somebody has switched on or off since.',
      },
    },
    () => {
      h.list = [entry('off'), entry('on', { enabled: false })];
      h.sync();
      expect(row(h.testDb, 'on')?.enabled).toBe(0);
      const set = h.testDb.db.prepare(
        'UPDATE jobs SET enabled = ? WHERE id = ?',
      );
      set.run(0, 'off');
      set.run(1, 'on');

      const result = h.sync();

      expect(row(h.testDb, 'off')?.enabled).toBe(0);
      expect(row(h.testDb, 'on')?.enabled).toBe(1);
      expect(result.details.enabledDrift).toEqual([
        { id: 'off', source: true, stored: false, reset: false },
        { id: 'on', source: false, stored: true, reset: false },
      ]);
    },
  );

  it(
    'leaves fields the manifest omits unchanged (DD#75)',
    {
      meta: {
        harm: 'data-loss',
        catches:
          "A sync clears job settings the script's manifest does not mention, such as the alert channel.",
      },
    },
    () => {
      h.list = [entry('a', { on_failure: 'C1' })];
      h.sync();
      h.list = [entry('a')];

      h.sync();

      expect(row(h.testDb, 'a')?.on_failure).toBe('C1');
    },
  );
});
