import { beforeEach, describe, expect, it } from 'vitest';
import type { NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { createUser, resetDb } from '../db';
import { actAs } from '../auth';
import { jsonRequest } from '../request';

import * as budgets from '@/app/api/budgets/route';
import * as budgetById from '@/app/api/budgets/[id]/route';
import * as budgetSummary from '@/app/api/budgets/summary/route';
import * as dashboardSummary from '@/app/api/dashboard/summary/route';
import * as goals from '@/app/api/goals/route';
import * as goalById from '@/app/api/goals/[id]/route';
import * as importCsv from '@/app/api/import/csv/route';
import * as paymentMethods from '@/app/api/payment-methods/route';
import * as paymentMethodById from '@/app/api/payment-methods/[id]/route';
import * as transactions from '@/app/api/transactions/route';
import * as transactionById from '@/app/api/transactions/[id]/route';
import * as latestTransactions from '@/app/api/transactions/latest/route';

type Handler = (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => Promise<Response>;

const idCtx = (id: string) => ({ params: Promise.resolve({ id }) });

const protectedRoutes: [string, string, Handler][] = [
  ['GET', '/api/budgets', budgets.GET],
  ['POST', '/api/budgets', budgets.POST],
  ['GET', '/api/budgets/x', budgetById.GET],
  ['PUT', '/api/budgets/x', budgetById.PUT],
  ['DELETE', '/api/budgets/x', budgetById.DELETE],
  ['GET', '/api/budgets/summary', budgetSummary.GET],
  ['GET', '/api/dashboard/summary', dashboardSummary.GET],
  ['GET', '/api/goals', goals.GET],
  ['POST', '/api/goals', goals.POST],
  ['GET', '/api/goals/x', goalById.GET],
  ['PUT', '/api/goals/x', goalById.PUT],
  ['DELETE', '/api/goals/x', goalById.DELETE],
  ['POST', '/api/import/csv', importCsv.POST],
  ['GET', '/api/payment-methods', paymentMethods.GET],
  ['POST', '/api/payment-methods', paymentMethods.POST],
  ['GET', '/api/payment-methods/x', paymentMethodById.GET],
  ['PUT', '/api/payment-methods/x', paymentMethodById.PUT],
  ['DELETE', '/api/payment-methods/x', paymentMethodById.DELETE],
  ['GET', '/api/transactions', transactions.GET],
  ['POST', '/api/transactions', transactions.POST],
  ['GET', '/api/transactions/x', transactionById.GET],
  ['PUT', '/api/transactions/x', transactionById.PUT],
  ['DELETE', '/api/transactions/x', transactionById.DELETE],
  ['GET', '/api/transactions/latest', latestTransactions.GET],
];

describe('rotas protegidas sem sessão', () => {
  it.each(protectedRoutes)('%s %s → 401', async (method, url, handler) => {
    actAs(null);
    const res = await handler(jsonRequest(method, url, method === 'GET' || method === 'DELETE' ? undefined : {}), idCtx('x'));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: expect.any(String) });
  });
});

describe('isolamento entre usuários', () => {
  beforeEach(resetDb);

  async function seedUserA() {
    const a = await createUser();
    const b = await createUser();
    const paymentMethod = await prisma.paymentMethod.create({
      data: { userId: a.id, type: 'PIX', name: 'Pix do A' },
    });
    const budget = await prisma.budget.create({
      data: { userId: a.id, category: 'Mercado', limit: 50000, month: new Date('2026-11-01T00:00:00Z') },
    });
    const goal = await prisma.goal.create({
      data: { userId: a.id, name: 'Viagem', targetAmount: 100000, currentAmount: 0, deadline: new Date('2027-06-01T00:00:00Z') },
    });
    const transaction = await prisma.transaction.create({
      data: {
        userId: a.id,
        description: 'Supermercado',
        amount: 15000,
        date: new Date('2026-11-10T00:00:00Z'),
        category: 'Mercado',
        type: 'EXPENSE',
        status: 'PAID',
        paymentMethodId: paymentMethod.id,
      },
    });
    return { a, b, paymentMethod, budget, goal, transaction };
  }

  const cases = [
    {
      name: 'budget',
      handlers: budgetById,
      find: (id: string) => prisma.budget.findUnique({ where: { id } }),
      pick: (s: Awaited<ReturnType<typeof seedUserA>>) => s.budget.id,
      body: { category: 'Hackeado' },
    },
    {
      name: 'goal',
      handlers: goalById,
      find: (id: string) => prisma.goal.findUnique({ where: { id } }),
      pick: (s: Awaited<ReturnType<typeof seedUserA>>) => s.goal.id,
      body: { name: 'Hackeado' },
    },
    {
      name: 'payment-method',
      handlers: paymentMethodById,
      find: (id: string) => prisma.paymentMethod.findUnique({ where: { id } }),
      pick: (s: Awaited<ReturnType<typeof seedUserA>>) => s.paymentMethod.id,
      body: { name: 'Hackeado' },
    },
    {
      name: 'transaction',
      handlers: transactionById,
      find: (id: string) => prisma.transaction.findUnique({ where: { id } }),
      pick: (s: Awaited<ReturnType<typeof seedUserA>>) => s.transaction.id,
      body: { description: 'Hackeado' },
    },
  ];

  it.each(cases)('B não lê, altera nem apaga o $name de A (404)', async ({ name, handlers, find, pick, body }) => {
    const seed = await seedUserA();
    const id = pick(seed);
    const before = await find(id);
    actAs(seed.b.id);

    const get = await handlers.GET(jsonRequest('GET', `/api/${name}s/${id}`), idCtx(id));
    expect(get.status).toBe(404);

    const put = await handlers.PUT(jsonRequest('PUT', `/api/${name}s/${id}`, body), idCtx(id));
    expect(put.status).toBe(404);

    const del = await handlers.DELETE(jsonRequest('DELETE', `/api/${name}s/${id}`), idCtx(id));
    expect(del.status).toBe(404);

    expect(await find(id)).toEqual(before);
  });

  it('o dono continua acessando o próprio registro', async () => {
    const seed = await seedUserA();
    actAs(seed.a.id);
    const res = await budgetById.GET(jsonRequest('GET', `/api/budgets/${seed.budget.id}`), idCtx(seed.budget.id));
    expect(res.status).toBe(200);
    expect((await res.json()).id).toBe(seed.budget.id);
  });
});
