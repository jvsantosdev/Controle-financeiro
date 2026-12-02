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

/** Instante UTC da meia-noite do dia `day` (pode transbordar) de `month` (0-11) em São Paulo. */
function startOfDaySP(year: number, month: number, day: number): Date {
  const guess = Date.UTC(year, month, day);
  const first = guess - offsetMsSP(new Date(guess));
  // Recalcula com o offset do próprio instante encontrado (seguro se houver horário de verão).
  return new Date(guess - offsetMsSP(new Date(first)));
}

/** Limites do dia de `ref` em São Paulo; `end` exclusivo. */
export function dayRangeSP(ref: Date): { start: Date; end: Date } {
  const { year, month, day } = wallClockSP(ref);
  return { start: startOfDaySP(year, month - 1, day), end: startOfDaySP(year, month - 1, day + 1) };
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

/**
 * Datas só-dia (formulários e CSV) são gravadas ao meio-dia UTC: o mesmo dia do calendário
 * em Brasília (09:00) e em UTC. Assim o dia exibido e o mês do dashboard batem com o digitado.
 */
export function dateInputToISO(value: string): string {
  return `${value}T12:00:00.000Z`;
}

/** Hoje em Brasília no formato de `<input type="date">` ("AAAA-MM-DD"). */
export function todayInputSP(now: Date = new Date()): string {
  const { year, month, day } = wallClockSP(now);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Lê o mês de um parâmetro ("AAAA-MM", "AAAA-MM-DD" ou ISO completo), usando só o "AAAA-MM"
 * escrito, sem conversão de fuso. Sem valor, usa o mês corrente em Brasília. Devolve um instante
 * de referência dentro do mês (dia 15, meio-dia UTC) para `monthRangeSP`, ou `null` se inválido.
 */
export function parseMonthParam(value: string | null | undefined, now: Date = new Date()): Date | null {
  if (!value) {
    const { year, month } = wallClockSP(now);
    return new Date(Date.UTC(year, month - 1, 15, 12));
  }
  const match = /^(\d{4})-(\d{2})(?:$|-)/.exec(value);
  const month = match ? Number(match[2]) : 0;
  if (!match || month < 1 || month > 12) return null;
  return new Date(Date.UTC(Number(match[1]), month - 1, 15, 12));
}

/** Instante gravado no campo `month` de um orçamento: dia 1, meio-dia UTC. */
export function budgetMonthDate(ref: Date): Date {
  return new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth(), 1, 12));
}

/**
 * Filtro do campo `month` dos orçamentos: o mês do calendário em UTC. O campo é um rótulo de mês
 * (não um instante); a janela inclui as linhas antigas gravadas às 00:00 UTC do dia 1.
 */
export function budgetMonthRange(ref: Date): { gte: Date; lt: Date } {
  return {
    gte: new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth(), 1)),
    lt: new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth() + 1, 1)),
  };
}
