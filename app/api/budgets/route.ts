import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { route } from '@/lib/api/route';
import { assertNoDuplicateBudget, monthParamOrBadRequest } from '@/lib/api/budgets';
import { budgetMonthDate, budgetMonthRange } from '@/lib/finance/dates';
import { budgetSchema } from '@/lib/validation';

export const GET = route(async (request, { userId }) => {
  const month = request.nextUrl.searchParams.get('month');

  const where: Prisma.BudgetWhereInput = { userId };
  if (month) where.month = budgetMonthRange(monthParamOrBadRequest(month));

  const budgets = await prisma.budget.findMany({
    where,
    orderBy: { month: 'desc' },
  });

  return NextResponse.json(budgets);
});

export const POST = route(async (request, { userId }) => {
  const data = budgetSchema.parse(await request.json());
  const ref = monthParamOrBadRequest(data.month);

  await assertNoDuplicateBudget(userId, data.category, ref);

  const budget = await prisma.budget.create({
    data: {
      ...data,
      month: budgetMonthDate(ref),
      userId,
    },
  });

  return NextResponse.json(budget, { status: 201 });
});
