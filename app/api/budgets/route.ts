import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { HttpError, route } from '@/lib/api/route';
import { budgetSchema } from '@/lib/validation';

export const GET = route(async (request, { userId }) => {
  const month = request.nextUrl.searchParams.get('month');

  const where: Prisma.BudgetWhereInput = { userId };
  if (month) {
    const monthDate = new Date(month);
    where.month = {
      gte: new Date(monthDate.getFullYear(), monthDate.getMonth(), 1),
      lte: new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0),
    };
  }

  const budgets = await prisma.budget.findMany({
    where,
    orderBy: { month: 'desc' },
  });

  return NextResponse.json(budgets);
});

export const POST = route(async (request, { userId }) => {
  const data = budgetSchema.parse(await request.json());
  const monthDate = new Date(data.month);

  const existingBudget = await prisma.budget.findFirst({
    where: {
      userId,
      category: data.category,
      month: {
        gte: new Date(monthDate.getFullYear(), monthDate.getMonth(), 1),
        lte: new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0),
      },
    },
  });

  if (existingBudget) {
    throw new HttpError(409, 'Já existe um orçamento para esta categoria neste mês');
  }

  const budget = await prisma.budget.create({
    data: {
      ...data,
      month: monthDate,
      userId,
    },
  });

  return NextResponse.json(budget, { status: 201 });
});
