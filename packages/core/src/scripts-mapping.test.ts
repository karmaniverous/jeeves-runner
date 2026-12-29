import { describe, expect, it } from 'vitest';

import { manifestEntryToJob } from './scripts-mapping.js';

const rrstack = {
  timezone: 'UTC',
  timeUnit: 'ms',
  rules: [{ effect: 'event', options: { freq: 'hourly', interval: 4 } }],
};

describe('manifestEntryToJob', () => {
  it(
    'maps a full manifest to a launcher job (posix)',
    {
      meta: {
        harm: 'silent-failure',
        catches:
          "A setting in a script's manifest, such as its time limit, reaches the job wrong.",
      },
    },
    () => {
      const job = manifestEntryToJob(
        {
          id: 'admin-check',
          manifest: {
            id: 'admin-check',
            domain: 'admin',
            name: 'Check',
            description: 'Checks things',
            schedule: rrstack,
            type: 'script',
            overlap_policy: 'allow',
            timeout_seconds: 60,
            enabled: false,
            prerequisite: 'GitHub CLI auth',
            args: ['--verbose'],
            env: { FOO: 'bar' },
            on_failure: 'C1',
            on_success: null,
          },
        },
        '/srv/jeeves-scripts',
        'posix',
      );

      expect(job).toEqual({
        id: 'admin-check',
        name: 'Check',
        schedule: JSON.stringify(rrstack),
        script: '/srv/jeeves-scripts/bin/jeeves-scripts.js',
        args: ['run', 'admin-check', '--verbose'],
        type: 'script',
        description: 'Checks things',
        timeout_ms: 60000,
        overlap_policy: 'allow',
        enabled: false,
        env: { FOO: 'bar' },
        on_failure: 'C1',
        on_success: null,
        prerequisite: 'GitHub CLI auth',
        specified: [
          'name',
          'schedule',
          'script',
          'args',
          'type',
          'description',
          'timeout_ms',
          'overlap_policy',
          'env',
          'on_failure',
          'on_success',
        ],
      });
    },
  );
});
