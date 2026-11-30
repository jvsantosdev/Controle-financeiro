import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { notFound, route } from '@/lib/api/route';
import { updateBudgetSchema } from '@/lib/validation';

interface Context {
  params: Promise<{ id: string }>;
}

async function findOwnBudget(id: string, userId: string) {
  const budget = await prisma.budget.findFirst({ where: { id, userId } });
  if (!budget) throw notFound();
  return budget;
}

export const GET = route<Context>(async (_request, { params, userId }) => {
  const { id } = await params;
  return NextResponse.json(await findOwnBudget(id, userId));
});

export const PUT = route<Context>(async (request, { params, userId }) => {
  const { id } = await params;
  await findOwnBudget(id, userId);
  const data = updateBudgetSchema.parse(await request.json());

  const updatedData: Prisma.BudgetUpdateInput = {};
  if (data.category !== undefined) updatedData.category = data.category;
  if (data.limit !== undefined) updatedData.limit = data.limit;
  if (data.month !== undefined) updatedData.month = new Date(data.month);

  const budget = await prisma.budget.update({
    where: { id },
    data: updatedData,
  });

  return NextResponse.json(budget);
});

export const DELETE = route<Context>(async (_request, { params, userId }) => {
  const { id } = await params;
  await findOwnBudget(id, userId);
  await prisma.budget.delete({ where: { id } });
  return NextResponse.json({ message: 'Orçamento excluído' });
});
