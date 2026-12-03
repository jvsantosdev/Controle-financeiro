import { describe, expect, it } from 'vitest';
import { categoryIconKey } from '@/lib/ui/category-icon';

describe('categoryIconKey', () => {
  it('mercado e variações (caixa, espaços, acento) → cart', () => {
    for (const c of ['Mercado', 'supermercado', 'MERCADO ', 'Supermercado Extra']) {
      expect(categoryIconKey(c), c).toBe('cart');
    }
  });

  it('transporte → bus', () => {
    for (const c of ['Transporte', 'Uber', 'Combustível', 'combustivel']) {
      expect(categoryIconKey(c), c).toBe('bus');
    }
  });

  it('saúde e farmácia → pill', () => {
    for (const c of ['Saúde', 'saude', 'Farmácia']) {
      expect(categoryIconKey(c), c).toBe('pill');
    }
  });

  it('moradia → home, lazer → fun, alimentação → food', () => {
    expect(categoryIconKey('Moradia')).toBe('home');
    expect(categoryIconKey('Aluguel')).toBe('home');
    expect(categoryIconKey('Lazer')).toBe('fun');
    expect(categoryIconKey('Streaming')).toBe('fun');
    expect(categoryIconKey('Restaurante')).toBe('food');
    expect(categoryIconKey('Alimentação')).toBe('food');
  });

  it('desconhecida, vazia ou em branco → other, sem erro', () => {
    for (const c of ['', '   ', 'Xyz', '???']) {
      expect(categoryIconKey(c), JSON.stringify(c)).toBe('other');
    }
  });
});
