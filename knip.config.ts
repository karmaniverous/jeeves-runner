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
    'packages/core': { project: ['scripts/**/*.ts'] },
    // Run by hand, to record the plugin tool baseline.
    'packages/openclaw': {
      entry: ['vitest.tool-record.config.ts', 'src/test/toolRecord.record.ts'],
    },
    'packages/service': {
      project: ['scripts/**/*.ts'],
      // The scripts are run by hand; capture-wire.ts runs the recorder, in a
      // checkout of the recorded tag.
      entry: [
        'scripts/*.ts',
        'vitest.wire-record.config.ts',
        'src/test/wire/wireRecord.record.ts',
      ],
      // PlantUML is installed on the machine that renders the diagrams.
      ignoreBinaries: ['plantuml'],
    },
  },
});
