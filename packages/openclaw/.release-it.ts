/**
 * release-it config: the shared preset from `@karmaniverous/repo-tools`, for
 * the kinds this package has. Seeded once; this file is the repo's to change.
 *
 * @module
 */
import { createReleaseItConfig } from '@karmaniverous/repo-tools/release-it';

export default createReleaseItConfig({
  cwd: import.meta.dirname,
  // The package can't work without it, so a release must list it.
  siblings: ['@karmaniverous/jeeves-runner-core'],
});
