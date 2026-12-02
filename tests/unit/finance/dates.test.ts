import { describe, expect, it } from 'vitest';
import {
  budgetMonthDate,
  budgetMonthRange,
  dateInputToISO,
  dayRangeSP,
  lastMonthsSP,
  monthRangeSP,
  parseMonthParam,
  todayInputSP,
} from '@/lib/finance/dates';
import { formatDatePtBR } from '@/lib/validation';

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

describe('dayRangeSP', () => {
  it('02:00 UTC ainda é o dia anterior em Brasília; fim exclusivo', () => {
    const { start, end } = dayRangeSP(new Date('2026-12-02T02:00:00Z'));
    expect(start.toISOString()).toBe('2026-12-01T03:00:00.000Z');
    expect(end.toISOString()).toBe('2026-12-02T03:00:00.000Z');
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

describe('datas só-dia (formulários)', () => {
  it('dateInputToISO grava ao meio-dia UTC, que é o mesmo dia em Brasília', () => {
    expect(dateInputToISO('2026-12-01')).toBe('2026-12-01T12:00:00.000Z');
  });

  it('todayInputSP usa o dia de Brasília (22:00 de 30/11 em SP = 01:00 UTC de 01/12)', () => {
    expect(todayInputSP(new Date('2026-12-01T01:00:00Z'))).toBe('2026-11-30');
    expect(todayInputSP(new Date('2026-12-01T03:00:00Z'))).toBe('2026-12-01');
  });

  it('formatDatePtBR mostra o dia gravado, sem depender do fuso do navegador', () => {
    const tz = process.env.TZ;
    process.env.TZ = 'America/Sao_Paulo';
    try {
      expect(formatDatePtBR('2026-12-01T00:00:00.000Z')).toBe('01/12/2026'); // linhas antigas do formulário
      expect(formatDatePtBR('2026-12-01T12:00:00.000Z')).toBe('01/12/2026');
    } finally {
      process.env.TZ = tz;
    }
  });
});

describe('parâmetro de mês dos orçamentos', () => {
  it('aceita AAAA-MM, AAAA-MM-DD e ISO completo, usando só o mês escrito', () => {
    for (const v of ['2026-11', '2026-11-01', '2026-11-01T00:00:00.000Z', '2026-11-30T23:00:00.000Z']) {
      const ref = parseMonthParam(v)!;
      expect(monthRangeSP(ref).start.toISOString(), v).toBe('2026-11-01T03:00:00.000Z');
    }
  });

  it('sem parâmetro usa o mês corrente em Brasília; inválido devolve null', () => {
    const ref = parseMonthParam(null, new Date('2026-12-01T01:00:00Z'))!; // 30/11 22:00 em SP
    expect(monthRangeSP(ref).start.toISOString()).toBe('2026-11-01T03:00:00.000Z');
    expect(parseMonthParam('novembro')).toBeNull();
    expect(parseMonthParam('2026-13')).toBeNull();
  });

  it('mês do orçamento: rótulo gravado ao meio-dia UTC do dia 1 e janela que inclui linhas antigas (00:00 UTC)', () => {
    const ref = parseMonthParam('2026-11')!;
    expect(budgetMonthDate(ref).toISOString()).toBe('2026-11-01T12:00:00.000Z');
    const { gte, lt } = budgetMonthRange(ref);
    expect(gte.toISOString()).toBe('2026-11-01T00:00:00.000Z');
    expect(lt.toISOString()).toBe('2026-12-01T00:00:00.000Z');
  });
});
