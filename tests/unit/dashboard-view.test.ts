import { describe, expect, it } from 'vitest';
import { monthDelta, netSeries, savingsRate, type MonthPoint } from '@/lib/finance/dashboard-view';

const p = (income: number, expenses: number, month = 'm'): MonthPoint => ({ month, income, expenses });

describe('netSeries', () => {
  it('devolve entradas menos saídas por mês, na ordem recebida', () => {
    expect(netSeries([p(100, 40), p(50, 80)])).toEqual([60, -30]);
  });

  it('devolve lista vazia para série vazia', () => {
    expect(netSeries([])).toEqual([]);
  });
});

describe('monthDelta', () => {
  it('sobe 50% quando o saldo líquido vai de 100 para 150', () => {
    expect(monthDelta([p(100, 0), p(150, 0)])).toEqual({ pct: 50, direction: 'up' });
  });

  it('cai 50% quando o saldo líquido vai de 100 para 50', () => {
    expect(monthDelta([p(100, 0), p(50, 0)])).toEqual({ pct: -50, direction: 'down' });
  });

  it('fica estável quando não muda', () => {
    expect(monthDelta([p(100, 0), p(100, 0)])).toEqual({ pct: 0, direction: 'flat' });
  });

  it('devolve null sem base (mês anterior zerado) em vez de dividir por zero', () => {
    expect(monthDelta([p(0, 0), p(100, 0)])).toBeNull();
  });

  it('devolve null com menos de 2 pontos', () => {
    expect(monthDelta([p(100, 0)])).toBeNull();
    expect(monthDelta([])).toBeNull();
  });

  it('usa o módulo do mês anterior quando ele foi negativo e nunca devolve NaN/Infinity', () => {
    const d = monthDelta([p(0, 100), p(0, 50)]);
    expect(d).toEqual({ pct: 50, direction: 'up' });
    expect(Number.isFinite(d!.pct)).toBe(true);
  });

  it('só olha os dois últimos meses', () => {
    expect(monthDelta([p(1, 0), p(100, 0), p(150, 0)])).toEqual({ pct: 50, direction: 'up' });
  });
});

describe('savingsRate', () => {
  it('calcula a economia em % com 1 casa decimal', () => {
    expect(savingsRate(420000, 101540)).toBe(75.8);
  });

  it('devolve null sem entradas', () => {
    expect(savingsRate(0, 1000)).toBeNull();
    expect(savingsRate(-5, 0)).toBeNull();
  });

  it('fica negativa quando gasta mais do que entra', () => {
    expect(savingsRate(1000, 1500)).toBe(-50);
  });
});
