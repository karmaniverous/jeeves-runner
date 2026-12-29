/**
 * knip config: the shared preset from `@karmaniverous/repo-tools`, with an
 * entry and a project for every workspace. Seeded once; this file is the
 * repo's to change.
 *
 * @module
 */
import { createKnipConfig } from '@karmaniverous/repo-tools/knip';

export default createKnipConfig({
  root: import.meta.dirname,
  overrides: {
    'packages/service': {
      // Run by hand: the job seeder.
      entry: ['scripts/seed-jobs.ts'],
      // PlantUML is installed on the machine that renders the diagrams.
      ignoreBinaries: ['plantuml'],
    },
  },
});
