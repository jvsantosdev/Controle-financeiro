import { categoryKey } from './categories';
import { lastMonthsSP, monthRangeSP } from './dates';

/** O mínimo de uma transação que os cálculos do dashboard usam. Valores em centavos, sempre positivos. */
export type TxLite = {
  amount: number;
  type: 'INCOME' | 'EXPENSE';
  status: 'PAID' | 'PENDING';
  date: Date;
  category: string;
  paymentMethodType?: string | null;
};

export type DashboardSummary = {
  totalBalance: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  pendingTransactions: number;
  paymentMethodsCount: number;
  upcomingBills: number;
};

const signed = (t: TxLite) => (t.type === 'INCOME' ? t.amount : -t.amount);
const inRange = (d: Date, r: { start: Date; end: Date }) => d >= r.start && d < r.end;

export function summarize(txs: TxLite[], now: Date, paymentMethodsCount: number): DashboardSummary {
  const month = monthRangeSP(now);
  const summary: DashboardSummary = {
    totalBalance: 0,
    monthlyIncome: 0,
    monthlyExpenses: 0,
    pendingTransactions: 0,
    paymentMethodsCount,
    upcomingBills: 0,
  };

  for (const t of txs) {
    if (t.status === 'PENDING') {
      summary.pendingTransactions += 1;
      if (t.type === 'EXPENSE' && t.paymentMethodType === 'CREDIT_CARD') summary.upcomingBills += t.amount;
      continue;
    }
    if (t.date <= now) summary.totalBalance += signed(t);
    if (inRange(t.date, month)) {
      if (t.type === 'INCOME') summary.monthlyIncome += t.amount;
      else summary.monthlyExpenses += t.amount;
    }
  }
  return summary;
}

/** Entradas e saídas pagas por mês, nos últimos `months` meses (em São Paulo). */
export function incomeExpenseSeries(
  txs: TxLite[],
  now: Date,
  months = 6,
): { month: string; income: number; expenses: number }[] {
  return lastMonthsSP(now, months).map((m) => {
    let income = 0;
    let expenses = 0;
    for (const t of txs) {
      if (t.status !== 'PAID' || !inRange(t.date, m)) continue;
      if (t.type === 'INCOME') income += t.amount;
      else expenses += t.amount;
    }
    return { month: m.label, income, expenses };
  });
}

/** Despesas pagas do mês corrente por categoria (sem distinguir acento/caixa), da maior para a menor. */
export function categoryDistribution(txs: TxLite[], now: Date): { category: string; amount: number }[] {
  const month = monthRangeSP(now);
  const groups = new Map<string, { category: string; amount: number }>();
  for (const t of txs) {
    if (t.type !== 'EXPENSE' || t.status !== 'PAID' || !inRange(t.date, month)) continue;
    const key = categoryKey(t.category);
    const group = groups.get(key);
    if (group) group.amount += t.amount;
    else groups.set(key, { category: t.category.trim(), amount: t.amount });
  }
  return [...groups.values()].sort((a, b) => b.amount - a.amount);
}
