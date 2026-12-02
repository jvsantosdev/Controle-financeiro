import { describe, expect, it } from 'vitest';
import { isSamePurchase, markDuplicates, type PurchaseKey } from '@/lib/finance/duplicates';

const base: PurchaseKey = { description: 'Padaria do Zé', amount: 12.5, date: '2026-11-20', time: null };

describe('isSamePurchase', () => {
  it('é igual com mesma data, valor e local sem horário', () => {
    expect(isSamePurchase(base, { ...base })).toBe(true);
  });
  it('é igual com horário igual', () => {
    expect(isSamePurchase({ ...base, time: '19:42' }, { ...base, time: '19:42' })).toBe(true);
  });
  it('é diferente com horários diferentes', () => {
    expect(isSamePurchase({ ...base, time: '19:42' }, { ...base, time: '20:10' })).toBe(false);
  });
  it('é igual quando só um lado tem horário', () => {
    expect(isSamePurchase({ ...base, time: '19:42' }, base)).toBe(true);
  });
  it('é diferente se valor, data ou local diferem', () => {
    expect(isSamePurchase(base, { ...base, amount: 13 })).toBe(false);
    expect(isSamePurchase(base, { ...base, date: '2026-11-21' })).toBe(false);
    expect(isSamePurchase(base, { ...base, description: 'Mercado Central' })).toBe(false);
  });
});

describe('markDuplicates', () => {
  it('marca o que já existe', () => {
    const existing = [
      { description: 'Padaria do Zé', amount: 12.5, date: new Date('2026-11-20T12:00:00Z'), purchaseTime: null },
    ];
    expect(markDuplicates([base, { ...base, amount: 99 }], existing)).toEqual([true, false]);
  });
  it('marca repetido dentro da própria lista só com o mesmo horário', () => {
    const a = { ...base, time: '19:42' };
    expect(markDuplicates([a, { ...a }], [])).toEqual([false, true]);
    expect(markDuplicates([a, { ...a, time: '20:10' }], [])).toEqual([false, false]);
  });
});
