import { describe, expect, it } from 'vitest';
import { lastMonthsSP, monthRangeSP } from '@/lib/finance/dates';

describe('monthRangeSP', () => {
  it('limites do mês em São Paulo (UTC-3), fim exclusivo', () => {
    const { start, end } = monthRangeSP(new Date('2026-11-15T12:00:00Z'));
    expect(start.toISOString()).toBe('2026-11-01T03:00:00.000Z');
    expect(end.toISOString()).toBe('2026-12-01T03:00:00.000Z');
  });

  it('23:30 do dia 31 em SP (02:30 UTC do dia 1) pertence ao mês do dia 31', () => {
    const ref = new Date('2026-11-01T02:30:00Z'); // 31/10 23:30 em Brasília
    const { start, end } = monthRangeSP(ref);
    expect(start.toISOString()).toBe('2026-10-01T03:00:00.000Z');
    expect(end.toISOString()).toBe('2026-11-01T03:00:00.000Z');
    expect(ref >= start && ref < end).toBe(true);
  });

  it('virada de ano', () => {
    const { start, end } = monthRangeSP(new Date('2026-12-31T20:00:00Z'));
    expect(start.toISOString()).toBe('2026-12-01T03:00:00.000Z');
    expect(end.toISOString()).toBe('2027-01-01T03:00:00.000Z');
  });
});

describe('lastMonthsSP', () => {
  it('n meses terminando no mês de ref, do mais antigo ao atual, com rótulo PT-BR', () => {
    const months = lastMonthsSP(new Date('2026-02-10T12:00:00Z'), 3);
    expect(months.map((m) => m.key)).toEqual(['2025-12', '2026-01', '2026-02']);
    expect(months.map((m) => m.label)).toEqual(['Dez', 'Jan', 'Fev']);
    expect(months[0].start.toISOString()).toBe('2025-12-01T03:00:00.000Z');
    expect(months[2].end.toISOString()).toBe('2026-03-01T03:00:00.000Z');
  });
});
