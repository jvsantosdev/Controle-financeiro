/** Um mês da série de entradas e saídas (mesmo formato de `incomeExpenseSeries`). Valores em centavos. */
export type MonthPoint = { month: string; income: number; expenses: number };

/** Saldo líquido (entradas menos saídas) de cada mês, na ordem recebida. */
export function netSeries(points: MonthPoint[]): number[] {
  return points.map((p) => p.income - p.expenses);
}

/**
 * Variação percentual do saldo líquido do último mês contra o anterior.
 * `null` quando há menos de 2 meses ou o anterior é zero (sem base de comparação).
 * Usa o módulo do mês anterior, então sair de -100 para -50 conta como alta de 50%.
 */
export function monthDelta(
  points: MonthPoint[],
): { pct: number; direction: 'up' | 'down' | 'flat' } | null {
  if (points.length < 2) return null;
  const nets = netSeries(points);
  const previous = nets[nets.length - 2];
  const current = nets[nets.length - 1];
  if (previous === 0) return null;
  const pct = Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
  return { pct, direction: pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat' };
}

/** Quanto das entradas sobrou, em % com 1 casa. `null` se não houve entrada. */
export function savingsRate(income: number, expenses: number): number | null {
  if (income <= 0) return null;
  return Math.round(((income - expenses) / income) * 1000) / 10;
}
