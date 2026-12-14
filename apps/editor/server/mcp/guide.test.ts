// La skill (skills/euml-diagrams/SKILL.md) sale de guide.ts: si cambian las reglas, esta prueba avisa.
// UPDATE_SKILL=1 pnpm --filter @euml/editor test la vuelve a escribir.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { notationReference, skillMarkdown, LAYOUT_RULES } from './guide';

const FILE = fileURLToPath(new URL('../../../../skills/euml-diagrams/SKILL.md', import.meta.url));

it('the skill matches the MCP guide', () => {
  if (process.env.UPDATE_SKILL) writeFileSync(FILE, skillMarkdown());
  expect(readFileSync(FILE, 'utf8')).toBe(skillMarkdown());
  expect(notationReference()).toContain(LAYOUT_RULES);
});
