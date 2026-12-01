import { describe, expect, it } from 'vitest';
import { budgetProgress } from '@/lib/finance/budgets';

describe('budgetProgress', () => {
  it('soma despesas de categorias equivalentes (caixa, acento, espaços)', () => {
    const [b] = budgetProgress(
      [{ category: 'Alimentação', limit: 100000 }],
      [
        { category: 'alimentacao', amount: 20000 },
        { category: 'ALIMENTAÇÃO ', amount: 5000 },
        { category: 'Transporte', amount: 9999 },
      ],
    );
    expect(b.spent).toBe(25000);
    expect(b.remaining).toBe(75000);
    expect(b.progress).toBe(25);
  });

  it('limita o progresso a 100 e aceita orçamento sem gasto', () => {
    const [over, none] = budgetProgress(
      [
        { category: 'Lazer', limit: 1000 },
        { category: 'Saúde', limit: 1000 },
      ],
      [{ category: 'lazer', amount: 5000 }],
    );
    expect(over.progress).toBe(100);
    expect(over.remaining).toBe(-4000);
    expect(none.spent).toBe(0);
  });
});
