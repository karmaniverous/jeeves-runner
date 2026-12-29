/** OpenClaw can load every shipped skill. */

import { readdirSync, readFileSync } from 'node:fs';

import { validateSkillFrontmatter } from '@karmaniverous/jeeves';
import { expect, it } from 'vitest';

it(
  'ships only skills with valid frontmatter',
  {
    meta: {
      harm: 'silent-failure',
      catches:
        'A skill loses its name or description, so OpenClaw leaves it out.',
    },
  },
  () => {
    const skills = new URL('../skills/', import.meta.url);
    const names = readdirSync(skills);
    expect(names).not.toEqual([]);
    for (const name of names) {
      validateSkillFrontmatter(
        readFileSync(new URL(`${name}/SKILL.md`, skills), 'utf8'),
      );
    }
  },
);
