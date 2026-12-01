import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import { createUser, resetDb } from '../db';
import { actAs } from '../auth';
import { jsonRequest } from '../request';

import * as transactions from '@/app/api/transactions/route';
import * as budgets from '@/app/api/budgets/route';
import * as summary from '@/app/api/budgets/summary/route';

const noParams = { params: Promise.resolve({}) };

describe('categorias consistentes', () => {
  beforeEach(resetDb);

  it('POST de transação grava a categoria normalizada', async () => {
    const u = await createUser();
    actAs(u.id);
    const res = await transactions.POST(
      jsonRequest('POST', '/api/transactions', {
        description: 'Feira',
        amount: 1000,
        date: '2026-11-10T12:00:00.000Z',
        category: '  mercado ',
        type: 'EXPENSE',
      }),
      noParams,
    );
    expect(res.status).toBe(201);
    expect((await res.json()).category).toBe('Mercado');
  });

  it('POST de orçamento grava a categoria normalizada', async () => {
    const u = await createUser();
    actAs(u.id);
    const res = await budgets.POST(
      jsonRequest('POST', '/api/budgets', { category: ' mercado', limit: 50000, month: '2026-11-15T12:00:00.000Z' }),
      noParams,
    );
    expect(res.status).toBe(201);
    expect((await res.json()).category).toBe('Mercado');
  });

  it('summary soma despesas pagas com categorias equivalentes (linhas antigas não normalizadas)', async () => {
    const u = await createUser();
    await prisma.budget.create({
      data: { userId: u.id, category: 'Mercado', limit: 100000, month: new Date('2026-11-15T12:00:00Z') },
    });
    const mk = (category: string, amount: number, status: 'PAID' | 'PENDING' = 'PAID') =>
      prisma.transaction.create({
        data: {
          userId: u.id,
          description: 'x',
          amount,
          category,
          type: 'EXPENSE',
          status,
          date: new Date('2026-11-12T12:00:00Z'),
        },
      });
    await mk('mercado', 10000);
    await mk('MERCADO ', 5000);
    await mk('Mercado', 99999, 'PENDING');

    actAs(u.id);
    const res = await summary.GET(jsonRequest('GET', '/api/budgets/summary?month=2026-11-15T12:00:00.000Z'), noParams);
    const body = await res.json();
    expect(body.budgets[0].spent).toBe(15000);
    expect(body.summary.totalSpent).toBe(15000);
  });
});
