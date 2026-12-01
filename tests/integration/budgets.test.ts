import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import { createUser, resetDb } from '../db';
import { actAs } from '../auth';
import { jsonRequest } from '../request';

import * as transactions from '@/app/api/transactions/route';
import * as budgets from '@/app/api/budgets/route';
import * as summary from '@/app/api/budgets/summary/route';
import * as budgetById from '@/app/api/budgets/[id]/route';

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

describe('orçamento duplicado no mês', () => {
  beforeEach(resetDb);

  const post = (category: string, month = '2026-11-01T00:00:00.000Z') =>
    budgets.POST(jsonRequest('POST', '/api/budgets', { category, limit: 50000, month }), noParams);

  it('recusa categoria equivalente (acento e caixa) no mesmo mês com 409', async () => {
    const u = await createUser();
    actAs(u.id);
    expect((await post('Alimentação')).status).toBe(201);

    const res = await post('alimentacao', '2026-11-20T12:00:00.000Z');
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe('Já existe um orçamento para esta categoria neste mês');
    expect(await prisma.budget.count({ where: { userId: u.id } })).toBe(1);
  });

  it('linha antiga não normalizada ("mercado") também bloqueia "Mercado"', async () => {
    const u = await createUser();
    await prisma.budget.create({
      data: { userId: u.id, category: 'mercado', limit: 1000, month: new Date('2026-11-01T00:00:00Z') },
    });
    actAs(u.id);
    expect((await post('Mercado')).status).toBe(409);
  });

  it('permite a mesma categoria em outro mês ou para outro usuário', async () => {
    const a = await createUser();
    const b = await createUser();
    actAs(a.id);
    expect((await post('Alimentação')).status).toBe(201);
    expect((await post('Alimentação', '2026-12-01T00:00:00.000Z')).status).toBe(201);
    actAs(b.id);
    expect((await post('Alimentação')).status).toBe(201);
  });

  it('PUT que muda a categoria para uma equivalente já existente no mês devolve 409', async () => {
    const u = await createUser();
    actAs(u.id);
    await post('Alimentação');
    const other = await (await post('Lazer')).json();

    const res = await budgetById.PUT(
      jsonRequest('PUT', `/api/budgets/${other.id}`, { category: 'ALIMENTACAO' }),
      { params: Promise.resolve({ id: other.id }) },
    );
    expect(res.status).toBe(409);
    expect((await prisma.budget.findUnique({ where: { id: other.id } }))!.category).toBe('Lazer');

    // Editar o próprio orçamento sem mudar de categoria continua permitido.
    const self = await budgetById.PUT(
      jsonRequest('PUT', `/api/budgets/${other.id}`, { category: 'lazer', limit: 70000 }),
      { params: Promise.resolve({ id: other.id }) },
    );
    expect(self.status).toBe(200);
  });
});
