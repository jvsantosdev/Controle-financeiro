import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import { monthRangeSP } from '@/lib/finance/dates';
import { createUser, resetDb } from '../db';
import { actAs } from '../auth';
import { jsonRequest } from '../request';

import * as summaryRoute from '@/app/api/dashboard/summary/route';
import * as latestRoute from '@/app/api/transactions/latest/route';

const noParams = { params: Promise.resolve({}) };

type TxInput = {
  userId: string;
  amount: number;
  type: 'INCOME' | 'EXPENSE';
  status?: 'PAID' | 'PENDING';
  date: Date;
  category?: string;
  description?: string;
  paymentMethodId?: string;
};

function createTx(t: TxInput) {
  return prisma.transaction.create({
    data: {
      description: t.description ?? 'Lançamento',
      category: t.category ?? 'Outros',
      status: t.status ?? 'PAID',
      userId: t.userId,
      amount: t.amount,
      type: t.type,
      date: t.date,
      paymentMethodId: t.paymentMethodId,
    },
  });
}

describe('GET /api/dashboard/summary', () => {
  beforeEach(resetDb);

  it('devolve só os números do usuário logado', async () => {
    const a = await createUser();
    const b = await createUser();
    const cardA = await prisma.paymentMethod.create({ data: { userId: a.id, type: 'CREDIT_CARD', name: 'Cartão A' } });
    await prisma.paymentMethod.create({ data: { userId: b.id, type: 'PIX', name: 'Pix B' } });
    const cardB = await prisma.paymentMethod.create({ data: { userId: b.id, type: 'CREDIT_CARD', name: 'Cartão B' } });

    // Um minuto depois do início do mês corrente em Brasília: dentro do mês e no passado.
    const inMonth = new Date(monthRangeSP(new Date()).start.getTime() + 60_000);

    await createTx({ userId: a.id, amount: 100000, type: 'INCOME', date: inMonth, category: 'Salário' });
    await createTx({ userId: a.id, amount: 30000, type: 'EXPENSE', date: inMonth, category: 'Mercado' });
    await createTx({ userId: a.id, amount: 2000, type: 'EXPENSE', date: inMonth, category: ' mercado ' });
    await createTx({
      userId: a.id,
      amount: 5000,
      type: 'EXPENSE',
      status: 'PENDING',
      date: inMonth,
      paymentMethodId: cardA.id,
    });

    await createTx({ userId: b.id, amount: 999999, type: 'INCOME', date: inMonth });
    await createTx({ userId: b.id, amount: 77777, type: 'EXPENSE', date: inMonth, category: 'Mercado' });
    await createTx({
      userId: b.id,
      amount: 8888,
      type: 'EXPENSE',
      status: 'PENDING',
      date: inMonth,
      paymentMethodId: cardB.id,
    });

    actAs(a.id);
    const res = await summaryRoute.GET(jsonRequest('GET', '/api/dashboard/summary'), noParams);
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.summary).toEqual({
      totalBalance: 68000,
      monthlyIncome: 100000,
      monthlyExpenses: 32000,
      pendingTransactions: 1,
      paymentMethodsCount: 1,
      upcomingBills: 5000,
    });
    expect(body.categories).toEqual([{ category: 'Mercado', amount: 32000 }]);
    expect(body.incomeExpense).toHaveLength(6);
    expect(body.incomeExpense.at(-1)).toMatchObject({ income: 100000, expenses: 32000 });
    expect(body.incomeExpense.slice(0, 5).every((m: { income: number; expenses: number }) => m.income === 0 && m.expenses === 0)).toBe(true);
  });

  it('usuário sem transações → zeros e listas vazias', async () => {
    const a = await createUser();
    actAs(a.id);
    const res = await summaryRoute.GET(jsonRequest('GET', '/api/dashboard/summary'), noParams);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.summary).toEqual({
      totalBalance: 0,
      monthlyIncome: 0,
      monthlyExpenses: 0,
      pendingTransactions: 0,
      paymentMethodsCount: 0,
      upcomingBills: 0,
    });
    expect(body.categories).toEqual([]);
    expect(body.incomeExpense).toHaveLength(6);
  });

  it('sem sessão → 401', async () => {
    const res = await summaryRoute.GET(jsonRequest('GET', '/api/dashboard/summary'), noParams);
    expect(res.status).toBe(401);
  });
});

describe('GET /api/transactions/latest', () => {
  beforeEach(resetDb);

  it('só do usuário logado, no máximo 5, por data desc e createdAt desc no empate', async () => {
    const a = await createUser();
    const b = await createUser();

    const day = (d: number) => new Date(Date.UTC(2026, 9, d, 15));
    await createTx({ userId: a.id, amount: 100, type: 'EXPENSE', date: day(1), description: 'd1' });
    const t5a = await createTx({ userId: a.id, amount: 100, type: 'EXPENSE', date: day(5), description: 'd5 antes' });
    const t3 = await createTx({ userId: a.id, amount: 100, type: 'EXPENSE', date: day(3), description: 'd3' });
    const t5b = await createTx({ userId: a.id, amount: 100, type: 'INCOME', date: day(5), description: 'd5 depois' });
    const t2 = await createTx({ userId: a.id, amount: 100, type: 'EXPENSE', date: day(2), description: 'd2' });
    const t4 = await createTx({ userId: a.id, amount: 100, type: 'EXPENSE', date: day(4), description: 'd4' });
    await createTx({ userId: b.id, amount: 100, type: 'EXPENSE', date: day(20), description: 'de B' });

    actAs(a.id);
    const res = await latestRoute.GET(jsonRequest('GET', '/api/transactions/latest'), noParams);
    expect(res.status).toBe(200);
    const body: { id: string; userId: string; amount: number; type: string }[] = await res.json();

    expect(body.map((t) => t.id)).toEqual([t5b.id, t5a.id, t4.id, t3.id, t2.id]);
    expect(body.every((t) => t.userId === a.id)).toBe(true);
    expect(body.every((t) => t.amount > 0)).toBe(true);
  });

  it('sem transações → lista vazia', async () => {
    const a = await createUser();
    actAs(a.id);
    const res = await latestRoute.GET(jsonRequest('GET', '/api/transactions/latest'), noParams);
    expect(await res.json()).toEqual([]);
  });
});
