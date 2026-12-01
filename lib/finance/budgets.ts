import { categoryKey } from './categories';

export type BudgetLite = { category: string; limit: number };
export type SpendLite = { category: string; amount: number };
export type BudgetWithSpending<B extends BudgetLite = BudgetLite> = B & {
  spent: number;
  remaining: number;
  progress: number;
};

/**
 * Gasto de cada orçamento: soma as despesas (já filtradas: pagas, do mês) cuja
 * categoria tem a mesma chave, ignorando caixa, acento e espaços. Valores em centavos.
 */
export function budgetProgress<B extends BudgetLite>(budgets: B[], txs: SpendLite[]): BudgetWithSpending<B>[] {
  const spendingByKey = new Map<string, number>();
  for (const t of txs) {
    const key = categoryKey(t.category);
    spendingByKey.set(key, (spendingByKey.get(key) ?? 0) + Math.abs(t.amount));
  }

  return budgets.map((budget) => {
    const spent = spendingByKey.get(categoryKey(budget.category)) ?? 0;
    const progress = budget.limit > 0 ? Math.min(100, Math.round((spent / budget.limit) * 100)) : 0;
    return { ...budget, spent, remaining: budget.limit - spent, progress };
  });
}
