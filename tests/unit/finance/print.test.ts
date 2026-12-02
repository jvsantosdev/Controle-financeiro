import { describe, expect, it } from 'vitest';
import { buildPrintItems, resolveReceiptDate } from '@/lib/finance/print';

const today = '2026-12-02';

const itemOk = {
  description: 'Padaria',
  amount: 12.5,
  day: 15,
  month: 11,
  year: null,
  time: null,
  kind: 'EXPENSE',
  category: 'Mercado',
  installment: null,
};

describe('resolveReceiptDate', () => {
  it('usa o ano corrente quando não informado', () => {
    expect(resolveReceiptDate(15, 11, null, today)).toBe('2026-11-15');
  });
  it('data no futuro volta um ano', () => {
    expect(resolveReceiptDate(28, 12, null, '2027-01-02')).toBe('2026-12-28');
  });
  it('devolve null quando a data não existe', () => {
    expect(resolveReceiptDate(31, 2, 2026, today)).toBeNull();
  });
  it('respeita o ano informado', () => {
    expect(resolveReceiptDate(10, 3, 2024, today)).toBe('2024-03-10');
  });
});

describe('buildPrintItems', () => {
  const ctx = { today, categories: ['Mercado'] };
  const one = (over: object) => buildPrintItems([{ ...itemOk, ...over }], ctx).items[0];

  it('converte reais em centavos e monta a data', () => {
    const it0 = one({ amount: 1234.56 });
    expect(it0.amount).toBe(123456);
    expect(it0.date).toBe('2026-11-15');
    expect(it0.type).toBe('EXPENSE');
    expect(it0.ignored).toBeNull();
  });

  it('REFUND vira INCOME', () => {
    expect(one({ kind: 'REFUND' }).type).toBe('INCOME');
  });

  it('BILL_PAYMENT é marcado como ignorado', () => {
    expect(one({ kind: 'BILL_PAYMENT' }).ignored).toBe('BILL_PAYMENT');
  });

  it('acrescenta a parcela na descrição sem duplicar', () => {
    const inst = { current: 3, total: 10 };
    expect(one({ description: 'Loja X', installment: inst }).description).toBe('Loja X (3/10)');
    expect(one({ description: 'Loja X (3/10)', installment: inst }).description).toBe('Loja X (3/10)');
  });

  it('reaproveita categoria existente ignorando caixa', () => {
    const r = one({ category: 'mercado' });
    expect(r.category).toBe('Mercado');
    expect(r.isNewCategory).toBe(false);
  });

  it('categoria nova é normalizada e marcada como nova', () => {
    const r = one({ category: 'pet shop' });
    expect(r.category).toBe('Pet shop');
    expect(r.isNewCategory).toBe(true);
  });

  it('categoria vazia vira Outros', () => {
    expect(one({ category: '' }).category).toBe('Outros');
  });

  it('itens malformados geram avisos e não derrubam os demais', () => {
    const { items, warnings } = buildPrintItems(
      [{ ...itemOk, amount: 0 }, { ...itemOk, amount: 10, day: 31, month: 2 }, itemOk],
      ctx,
    );
    expect(items).toHaveLength(1);
    expect(warnings).toHaveLength(2);
    expect(warnings[0]).toMatch(/^Item 1 ignorado: /);
    expect(warnings[1]).toMatch(/^Item 2 ignorado: /);
  });
});
