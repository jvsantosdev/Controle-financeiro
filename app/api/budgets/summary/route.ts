import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { route } from '@/lib/api/route';
import { budgetProgress } from '@/lib/finance/budgets';

export const GET = route(async (request, { userId }) => {
  const { searchParams } = new URL(request.url);
  const monthParam = searchParams.get('month') || new Date().toISOString();
  const month = new Date(monthParam);

  const startOfMonth = new Date(month.getFullYear(), month.getMonth(), 1);
  const endOfMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0, 23, 59, 59, 999);

  const budgets = await prisma.budget.findMany({
    where: {
      userId,
      month: {
        gte: startOfMonth,
        lte: endOfMonth,
      },
    },
    orderBy: { category: 'asc' },
  });

  const expenses = await prisma.transaction.findMany({
    where: {
      userId,
      date: {
        gte: startOfMonth,
        lte: endOfMonth,
      },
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
    month: month.toISOString(),
    budgets: budgetsWithSpending,
    summary: {
      totalLimit,
      totalSpent,
      overallProgress,
      budgetCount: budgets.length,
    },
  });
});
