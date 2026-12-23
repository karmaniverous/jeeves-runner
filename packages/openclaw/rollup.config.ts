/**
 * Rollup config: the shared preset from `@karmaniverous/repo-tools`, with the
 * plugin's skills copied beside it.
 *
 * @module
 */
import { createRollupConfig } from '@karmaniverous/repo-tools/rollup';
import copyPlugin from 'rollup-plugin-copy';

export default createRollupConfig({
  entries: { index: 'src/index.ts' },
  plugins: () => [
    copyPlugin({ targets: [{ src: 'skills/*', dest: 'dist/skills' }] }),
  ],
});
