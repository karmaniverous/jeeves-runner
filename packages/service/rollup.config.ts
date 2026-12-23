/**
 * Rollup config: the shared preset from `@karmaniverous/repo-tools`, for the
 * library and the `jeeves-runner` command, with the SQL migrations copied
 * beside them.
 *
 * @module
 */
import { createRollupConfig } from '@karmaniverous/repo-tools/rollup';
import copyPlugin from 'rollup-plugin-copy';

export default createRollupConfig({
  entries: { index: 'src/index.ts' },
  bin: { 'jeeves-runner': 'src/cli/jeeves-runner/index.ts' },
  plugins: () => [
    copyPlugin({
      targets: [{ src: 'src/db/migrations/*.sql', dest: 'dist/db/migrations' }],
    }),
  ],
});
