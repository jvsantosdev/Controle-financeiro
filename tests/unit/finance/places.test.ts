import { describe, expect, it } from 'vitest';
import { normalizePlace, samePlace } from '@/lib/finance/places';

describe('normalizePlace', () => {
  it('remove prefixo de adquirente, acento e pontuação', () => {
    expect(normalizePlace('MP *Padaria  do Zé!')).toBe('padaria do ze');
  });
});

describe('samePlace', () => {
  it('reconhece o mesmo local com nomes diferentes', () => {
    expect(samePlace('IFD*IFOOD RESTAURANTE', 'iFood')).toBe(true);
    expect(samePlace('Padaria Pão Quente', 'PADARIA PAO QUENTE LTDA')).toBe(true);
  });

  it('diferencia locais distintos', () => {
    expect(samePlace('Pix Maria', 'Pix João')).toBe(false);
    expect(samePlace('Rei', 'Reino')).toBe(false);
  });

  it('compara parcelas', () => {
    expect(samePlace('Loja X (3/10)', 'Loja X (2/10)')).toBe(false);
    expect(samePlace('Loja X (3/10)', 'Loja X (3/10)')).toBe(true);
    expect(samePlace('Loja X (3/10)', 'Loja X')).toBe(true);
  });

  it('string vazia nunca é igual a nada', () => {
    expect(samePlace('', '')).toBe(false);
  });
});
