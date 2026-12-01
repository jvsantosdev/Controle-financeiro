import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import { dateInputToISO, lastMonthsSP } from '@/lib/finance/dates';
import { createUser, resetDb } from '../db';
import { actAs } from '../auth';
import { jsonRequest } from '../request';

import * as transactions from '@/app/api/transactions/route';
import * as transactionById from '@/app/api/transactions/[id]/route';
import * as dashboard from '@/app/api/dashboard/summary/route';
import * as budgets from '@/app/api/budgets/route';
import * as budgetSummary from '@/app/api/budgets/summary/route';

const noParams = { params: Promise.resolve({}) };

describe('limites de mês (fuso de Brasília)', () => {
  beforeEach(resetDb);

  it('transação do formulário no dia 1 conta no mês do dia 1 no dashboard e no orçamento', async () => {
    const u = await createUser();
    actAs(u.id);
    // Mês corrente em São Paulo, no formato "AAAA-MM" que o <input type="month"> usa.
    const [{ key }] = lastMonthsSP(new Date(), 1);

    const budgetRes = await budgets.POST(
      jsonRequest('POST', '/api/budgets', {
        category: 'Mercado',
        limit: 100000,
        month: new Date(`${key}-01`).toISOString(), // como o BudgetForm envia
      }),
      noParams,
    );
    expect(budgetRes.status).toBe(201);

    for (const [type, amount, category] of [
      ['INCOME', 500000, 'Salário'],
      ['EXPENSE', 12000, 'Mercado'],
    ] as const) {
      const res = await transactions.POST(
        jsonRequest('POST', '/api/transactions', {
          description: 'Dia 1',
          amount,
          date: dateInputToISO(`${key}-01`), // mesmo payload do TransactionForm
          category,
          type,
        }),
        noParams,
      );
      expect(res.status).toBe(201);
    }

    const dash = await (await dashboard.GET(jsonRequest('GET', '/api/dashboard/summary'), noParams)).json();
    expect(dash.summary.monthlyIncome).toBe(500000);
    expect(dash.summary.monthlyExpenses).toBe(12000);

    const sum = await (
      await budgetSummary.GET(jsonRequest('GET', `/api/budgets/summary?month=${key}-01`), noParams)
    ).json();
    expect(sum.summary.budgetCount).toBe(1);
    expect(sum.summary.totalSpent).toBe(12000);
  });

  it('data só-dia é gravada às 12:00 UTC na criação e na edição', async () => {
    const u = await createUser();
    actAs(u.id);
    const created = await (
      await transactions.POST(
        jsonRequest('POST', '/api/transactions', {
          description: 'Aluguel',
          amount: 150000,
          date: dateInputToISO('2026-12-01'),
          category: 'Moradia',
          type: 'EXPENSE',
        }),
        noParams,
      )
    ).json();
    expect(created.date).toBe('2026-12-01T12:00:00.000Z');

    const res = await transactionById.PUT(
      jsonRequest('PUT', `/api/transactions/${created.id}`, { date: dateInputToISO('2027-01-01') }),
      { params: Promise.resolve({ id: created.id }) },
    );
    expect(res.status).toBe(200);
    expect((await res.json()).date).toBe('2027-01-01T12:00:00.000Z');
  });

  it('janela do resumo de orçamentos é o mês de São Paulo', async () => {
    const u = await createUser();
    await prisma.budget.create({
      data: { userId: u.id, category: 'Mercado', limit: 100000, month: new Date('2026-11-01T00:00:00Z') },
    });
    const mk = (date: string, amount: number) =>
      prisma.transaction.create({
        data: { userId: u.id, description: 'x', amount, category: 'Mercado', type: 'EXPENSE', status: 'PAID', date: new Date(date) },
      });
    await mk('2026-11-01T03:00:00Z', 100); // 01/11 00:00 em Brasília → novembro
    await mk('2026-12-01T02:30:00Z', 200); // 30/11 23:30 em Brasília → novembro
    await mk('2026-11-01T02:59:00Z', 400); // 31/10 23:59 em Brasília → outubro
    await mk('2026-12-01T03:00:00Z', 800); // 01/12 00:00 em Brasília → dezembro

    actAs(u.id);
    for (const month of ['2026-11', '2026-11-01', '2026-11-15T12:00:00.000Z']) {
      const body = await (
        await budgetSummary.GET(jsonRequest('GET', `/api/budgets/summary?month=${month}`), noParams)
      ).json();
      expect(body.summary.budgetCount, month).toBe(1);
      expect(body.summary.totalSpent, month).toBe(300);
    }

    const list = await (await budgets.GET(jsonRequest('GET', '/api/budgets?month=2026-11-01'), noParams)).json();
    expect(list).toHaveLength(1);
    const dec = await (await budgets.GET(jsonRequest('GET', '/api/budgets?month=2026-12-01'), noParams)).json();
    expect(dec).toHaveLength(0);
  });
});
