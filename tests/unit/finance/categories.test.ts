import { describe, expect, it } from 'vitest';
import { categoryKey, collectCategories, normalizeCategory } from '@/lib/finance/categories';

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

describe('collectCategories', () => {
  it('remove duplicatas por chave, mantém a primeira grafia, ordena e ignora vazias', () => {
    expect(collectCategories(['Mercado', 'mercado', ' Lazer ', ''])).toEqual(['Lazer', 'Mercado']);
  });
});
