/**
 * Limites de mês no fuso de Brasília (America/Sao_Paulo), devolvidos como instantes UTC.
 * `end` é exclusivo: um instante `d` está no mês quando `start <= d < end`.
 */

const TIME_ZONE = 'America/Sao_Paulo';
const MONTH_LABELS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

const partsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

/** Data e hora de parede em São Paulo para o instante `d` (mês de 1 a 12). */
function wallClockSP(d: Date) {
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(partsFormatter.formatToParts(d).find((p) => p.type === type)?.value);
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour'),
    minute: get('minute'),
    second: get('second'),
  };
}

/** Diferença (ms) entre o relógio de São Paulo e o UTC no instante `d` (ex.: -3h). */
function offsetMsSP(d: Date): number {
  const w = wallClockSP(d);
  const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  return asUtc - Math.floor(d.getTime() / 1000) * 1000;
}

/** Instante UTC da meia-noite do dia 1 de `month` (0-11, pode transbordar) em São Paulo. */
function startOfMonthSP(year: number, month: number): Date {
  const guess = Date.UTC(year, month, 1);
  const first = guess - offsetMsSP(new Date(guess));
  // Recalcula com o offset do próprio instante encontrado (seguro se houver horário de verão).
  return new Date(guess - offsetMsSP(new Date(first)));
}

export function monthRangeSP(ref: Date): { start: Date; end: Date } {
  const { year, month } = wallClockSP(ref);
  return { start: startOfMonthSP(year, month - 1), end: startOfMonthSP(year, month) };
}

/** Os `n` meses terminando no mês de `ref` (em São Paulo), do mais antigo ao atual. */
export function lastMonthsSP(
  ref: Date,
  n: number,
): { key: string; label: string; start: Date; end: Date }[] {
  const { year, month } = wallClockSP(ref);
  const months = [];
  for (let i = n - 1; i >= 0; i--) {
    const m = month - 1 - i; // 0-11, pode ser negativo
    const y = year + Math.floor(m / 12);
    const m0 = ((m % 12) + 12) % 12;
    months.push({
      key: `${y}-${String(m0 + 1).padStart(2, '0')}`,
      label: MONTH_LABELS[m0],
      start: startOfMonthSP(y, m0),
      end: startOfMonthSP(y, m0 + 1),
    });
  }
  return months;
}
