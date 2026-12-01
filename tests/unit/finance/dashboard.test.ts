import { describe, expect, it } from 'vitest';
import {
  categoryDistribution,
  incomeExpenseSeries,
  summarize,
  type TxLite,
} from '@/lib/finance/dashboard';

const now = new Date('2026-11-20T15:00:00Z'); // 20/11/2026 12:00 em Brasília

const tx = (t: Partial<TxLite> & Pick<TxLite, 'amount' | 'type' | 'date'>): TxLite => ({
  status: 'PAID',
  category: 'Outros',
  paymentMethodType: null,
  ...t,
});

const fixture: TxLite[] = [
  // mês atual (nov/2026), pagas
  tx({ amount: 500000, type: 'INCOME', date: new Date('2026-11-05T12:00:00Z'), category: 'Salário' }),
  tx({ amount: 30000, type: 'EXPENSE', date: new Date('2026-11-06T12:00:00Z'), category: 'Alimentação' }),
  tx({ amount: 20000, type: 'EXPENSE', date: new Date('2026-11-07T12:00:00Z'), category: ' alimentacao ' }),
  tx({ amount: 15000, type: 'EXPENSE', date: new Date('2026-11-08T12:00:00Z'), category: 'Transporte' }),
  // paga, mas no futuro (ainda em novembro): fora do saldo, dentro do mês
  tx({ amount: 10000, type: 'EXPENSE', date: new Date('2026-11-28T12:00:00Z'), category: 'Lazer' }),
  // pendentes
  tx({
    amount: 40000,
    type: 'EXPENSE',
    status: 'PENDING',
    date: new Date('2026-11-10T12:00:00Z'),
    category: 'Alimentação',
    paymentMethodType: 'CREDIT_CARD',
  }),
  tx({
    amount: 7000,
    type: 'EXPENSE',
    status: 'PENDING',
    date: new Date('2026-11-11T12:00:00Z'),
    category: 'Contas',
    paymentMethodType: 'PIX',
  }),
  tx({ amount: 9000, type: 'INCOME', status: 'PENDING', date: new Date('2026-11-12T12:00:00Z'), category: 'Freela' }),
  // mês anterior (out/2026), pagas; a última é 23:30 do dia 31 em Brasília
  tx({ amount: 300000, type: 'INCOME', date: new Date('2026-10-05T12:00:00Z'), category: 'Salário' }),
  tx({ amount: 50000, type: 'EXPENSE', date: new Date('2026-11-01T02:30:00Z'), category: 'Alimentação' }),
];

describe('summarize', () => {
  it('calcula os cards com valores conferidos à mão', () => {
    // saldo: entradas pagas até agora 500000 + 300000 = 800000
    //        saídas pagas até agora 30000 + 20000 + 15000 + 50000 = 115000 (a de 28/11 é futura)
    //        800000 - 115000 = 685000
    // entradas do mês: 500000; saídas do mês: 30000 + 20000 + 15000 + 10000 = 75000
    // (a de 31/10 23:30 em Brasília é de outubro)
    expect(summarize(fixture, now, 2)).toEqual({
      totalBalance: 685000,
      monthlyIncome: 500000,
      monthlyExpenses: 75000,
      pendingTransactions: 3,
      paymentMethodsCount: 2,
      upcomingBills: 40000,
    });
  });

  it('transação às 23:30 do dia 31 em Brasília conta no mês do dia 31', () => {
    const late = [tx({ amount: 1000, type: 'EXPENSE', date: new Date('2026-11-01T02:30:00Z') })];
    // ainda é 31/10 em Brasília: conta em outubro
    expect(summarize(late, new Date('2026-11-01T02:45:00Z'), 0).monthlyExpenses).toBe(1000);
    // já é 01/11 em Brasília: não conta em novembro
    expect(summarize(late, new Date('2026-11-01T03:00:00Z'), 0).monthlyExpenses).toBe(0);
  });

  it('usuário sem transações → zeros', () => {
    expect(summarize([], now, 0)).toEqual({
      totalBalance: 0,
      monthlyIncome: 0,
      monthlyExpenses: 0,
      pendingTransactions: 0,
      paymentMethodsCount: 0,
      upcomingBills: 0,
    });
  });
});

describe('incomeExpenseSeries', () => {
  it('últimos 6 meses, só pagas, do mais antigo ao atual', () => {
    expect(incomeExpenseSeries(fixture, now)).toEqual([
      { month: 'Jun', income: 0, expenses: 0 },
      { month: 'Jul', income: 0, expenses: 0 },
      { month: 'Ago', income: 0, expenses: 0 },
      { month: 'Set', income: 0, expenses: 0 },
      { month: 'Out', income: 300000, expenses: 50000 },
      { month: 'Nov', income: 500000, expenses: 75000 },
    ]);
  });

  it('sem transações → meses zerados', () => {
    expect(incomeExpenseSeries([], now, 3)).toEqual([
      { month: 'Set', income: 0, expenses: 0 },
      { month: 'Out', income: 0, expenses: 0 },
      { month: 'Nov', income: 0, expenses: 0 },
    ]);
  });
});

describe('categoryDistribution', () => {
  it('despesas pagas do mês, agrupadas sem acento/caixa, rótulo da primeira grafia, decrescente', () => {
    expect(categoryDistribution(fixture, now)).toEqual([
      { category: 'Alimentação', amount: 50000 },
      { category: 'Transporte', amount: 15000 },
      { category: 'Lazer', amount: 10000 },
    ]);
  });

  it('sem transações → lista vazia', () => {
    expect(categoryDistribution([], now)).toEqual([]);
  });
});
