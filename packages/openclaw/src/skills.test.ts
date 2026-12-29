/** OpenClaw can load every skill the plugin's manifest names. */

import { readFileSync } from 'node:fs';

import { validateSkillFrontmatter } from '@karmaniverous/jeeves';
import { expect, it } from 'vitest';

import manifest from '../openclaw.plugin.json';

it(
  'names only skills with valid frontmatter',
  {
    meta: {
      harm: 'silent-failure',
      catches:
        'A skill is renamed or loses its name or description, so OpenClaw leaves it out.',
    },
  },
  () => {
    expect(manifest.skills).not.toEqual([]);
    for (const skill of manifest.skills) {
      // The build copies `skills/` to `dist/skills/`.
      const file = new URL(
        `../${skill.replace(/^dist\//, '')}/SKILL.md`,
        import.meta.url,
      );
      validateSkillFrontmatter(readFileSync(file, 'utf8'));
    }
  },
);
