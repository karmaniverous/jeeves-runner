import { beforeEach, describe, expect, it } from 'vitest';

import { entry, row, useScriptsSync } from '../../test-utils/scripts-sync.js';
import { formatSyncReport } from './sync-jobs.js';

describe('sync orphans (DD#69, DD#70)', () => {
  const h = useScriptsSync();

  beforeEach(() => {
    h.list = [entry('keep'), entry('gone')];
    h.sync();
    h.testDb.db
      .prepare(
        `INSERT INTO jobs (id, name, schedule, script) VALUES ('other', 'Other', '* * * * *', 'other.js')`,
      )
      .run();
    h.list = [entry('keep')];
  });

  it(
    '--prune disables launcher orphans only, never deletes',
    {
      meta: {
        harm: 'silent-failure',
        catches:
          'sync-jobs --prune also switches off jobs that were added by hand, which then stop without a trace.',
      },
    },
    () => {
      const result = h.sync({ prune: true });

      expect(row(h.testDb, 'gone')?.enabled).toBe(0);
      expect(row(h.testDb, 'other')?.enabled).toBe(1);
      expect(formatSyncReport(result)).toContain('  gone: disabled');
    },
  );
});
