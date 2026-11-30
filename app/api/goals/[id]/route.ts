import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { notFound, route } from '@/lib/api/route';
import { updateGoalSchema } from '@/lib/validation';

interface Context {
  params: Promise<{ id: string }>;
}

async function findOwnGoal(id: string, userId: string) {
  const goal = await prisma.goal.findFirst({ where: { id, userId } });
  if (!goal) throw notFound();
  return goal;
}

export const GET = route<Context>(async (_request, { params, userId }) => {
  const { id } = await params;
  return NextResponse.json(await findOwnGoal(id, userId));
});

export const PUT = route<Context>(async (request, { params, userId }) => {
  const { id } = await params;
  await findOwnGoal(id, userId);
  const data = updateGoalSchema.parse(await request.json());

  const updatedData: Prisma.GoalUpdateInput = {};
  if (data.name !== undefined) updatedData.name = data.name;
  if (data.targetAmount !== undefined) updatedData.targetAmount = data.targetAmount;
  if (data.currentAmount !== undefined) updatedData.currentAmount = data.currentAmount;
  if (data.deadline !== undefined) updatedData.deadline = new Date(data.deadline);

  const goal = await prisma.goal.update({
    where: { id },
    data: updatedData,
  });

  return NextResponse.json(goal);
});

export const DELETE = route<Context>(async (_request, { params, userId }) => {
  const { id } = await params;
  await findOwnGoal(id, userId);
  await prisma.goal.delete({ where: { id } });
  return NextResponse.json({ message: 'Meta excluída' });
});
