import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { route } from '@/lib/api/route';
import { monthParamOrBadRequest } from '@/lib/api/budgets';
import { budgetProgress } from '@/lib/finance/budgets';
import { budgetMonthDate, budgetMonthRange, monthRangeSP } from '@/lib/finance/dates';

export const GET = route(async (request, { userId }) => {
  const ref = monthParamOrBadRequest(new URL(request.url).searchParams.get('month'));
  // Mesma janela do dashboard: o mês em Brasília.
  const { start, end } = monthRangeSP(ref);

  const budgets = await prisma.budget.findMany({
    where: { userId, month: budgetMonthRange(ref) },
    orderBy: { category: 'asc' },
  });

  const expenses = await prisma.transaction.findMany({
    where: {
      userId,
      date: { gte: start, lt: end },
      type: 'EXPENSE',
      status: 'PAID',
    },
    select: { category: true, amount: true },
  });

  const budgetsWithSpending = budgetProgress(budgets, expenses);

  const totalLimit = budgets.reduce((sum: number, b) => sum + b.limit, 0);
  const totalSpent = budgetsWithSpending.reduce((sum: number, b) => sum + b.spent, 0);
  const overallProgress = totalLimit > 0 ? Math.min(100, Math.round((totalSpent / totalLimit) * 100)) : 0;

  return NextResponse.json({
    month: budgetMonthDate(ref).toISOString(),
    budgets: budgetsWithSpending,
    summary: {
      totalLimit,
      totalSpent,
      overallProgress,
      budgetCount: budgets.length,
    },
  });
});
