import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { route } from '@/lib/api/route';
import { paymentMethodSchema } from '@/lib/validation';

export const GET = route(async (_request, { userId }) => {
  const paymentMethods = await prisma.paymentMethod.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json(paymentMethods);
});

export const POST = route(async (request, { userId }) => {
  const data = paymentMethodSchema.parse(await request.json());

  const paymentMethod = await prisma.paymentMethod.create({
    data: {
      ...data,
      userId,
    },
  });

  return NextResponse.json(paymentMethod, { status: 201 });
});
