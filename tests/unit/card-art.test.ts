import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

it('cartão de crédito usa a arte Musgo e texto legível nos dois temas', () => {
  const src = readFileSync(join(__dirname, '..', '..', 'app', 'cards', 'page.tsx'), 'utf8');
  expect(src).toContain('var(--card-art-from)');
  expect(src).toContain('var(--card-art-to)');
  expect(src).not.toMatch(/isCredit\s*\?\s*'[^']*text-page/);
});
