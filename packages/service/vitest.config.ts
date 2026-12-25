/**
 * Vitest config: the shared preset from `@karmaniverous/repo-tools`, testing
 * against the other packages' source, never their build output (dist/).
 *
 * @module
 */
import { fileURLToPath } from 'node:url';

import { createVitestConfig } from '@karmaniverous/repo-tools/vitest';

export default createVitestConfig({
  root: import.meta.dirname,
  resolve: {
    alias: {
      '@karmaniverous/jeeves-runner-core': fileURLToPath(
        new URL('../core/src/index.ts', import.meta.url),
      ),
      '@karmaniverous/jeeves-runner-sdk': fileURLToPath(
        new URL('../sdk/src/index.ts', import.meta.url),
      ),
    },
  },
  test: { silent: 'passed-only' },
});
