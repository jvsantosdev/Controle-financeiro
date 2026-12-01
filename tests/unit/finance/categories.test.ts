import { describe, expect, it } from 'vitest';
import { categoryKey, normalizeCategory } from '@/lib/finance/categories';

describe('normalizeCategory', () => {
  it('trim, espaços colapsados e primeira letra maiúscula, resto preservado', () => {
    expect(normalizeCategory('  mercado   do  mês ')).toBe('Mercado do mês');
    expect(normalizeCategory('alimentação')).toBe('Alimentação');
    expect(normalizeCategory('iFood')).toBe('IFood');
    expect(normalizeCategory('ALIMENTAÇÃO')).toBe('ALIMENTAÇÃO');
    expect(normalizeCategory('   ')).toBe('');
  });
});

describe('categoryKey', () => {
  it('ignora acento, caixa e espaços nas pontas', () => {
    expect(categoryKey('Alimentação')).toBe(categoryKey(' alimentacao '));
    expect(categoryKey(' ALIMENTAÇÃO ')).toBe('alimentacao');
    expect(categoryKey('Mercado')).toBe(categoryKey('mercado'));
  });
});
