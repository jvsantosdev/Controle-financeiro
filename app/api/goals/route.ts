import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { route } from '@/lib/api/route';
import { goalSchema } from '@/lib/validation';

export const GET = route(async (request, { userId }) => {
  const status = request.nextUrl.searchParams.get('status');

  let goals = await prisma.goal.findMany({
    where: { userId },
    orderBy: { deadline: 'asc' },
  });

  if (status) {
    const now = new Date();
    if (status === 'active') {
      goals = goals.filter(
        (g) => g.currentAmount < g.targetAmount && new Date(g.deadline) >= now
      );
    } else if (status === 'completed') {
      goals = goals.filter((g) => g.currentAmount >= g.targetAmount);
    } else if (status === 'expired') {
      goals = goals.filter(
        (g) => g.currentAmount < g.targetAmount && new Date(g.deadline) < now
      );
    }
  }

  return NextResponse.json(goals);
});

export const POST = route(async (request, { userId }) => {
  const data = goalSchema.parse(await request.json());

  const goal = await prisma.goal.create({
    data: {
      ...data,
      deadline: new Date(data.deadline),
      userId,
    },
  });

  return NextResponse.json(goal, { status: 201 });
});
