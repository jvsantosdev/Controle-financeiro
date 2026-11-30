import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { route } from '@/lib/api/route';
import { assertOwnPaymentMethod } from '@/lib/api/ownership';
import { transactionSchema } from '@/lib/validation';

export const GET = route(async (request, { userId }) => {
  const { searchParams } = request.nextUrl;
  const type = searchParams.get('type');
  const category = searchParams.get('category');
  const startDate = searchParams.get('startDate');
  const endDate = searchParams.get('endDate');

  const where: Prisma.TransactionWhereInput = { userId };
  if (type === 'INCOME' || type === 'EXPENSE') where.type = type;
  if (category) where.category = category;
  if (startDate && endDate) {
    where.date = {
      gte: new Date(startDate),
      lte: new Date(endDate),
    };
  }

  const transactions = await prisma.transaction.findMany({
    where,
    orderBy: { date: 'desc' },
    include: { paymentMethod: true },
  });

  return NextResponse.json(transactions);
});

export const POST = route(async (request, { userId }) => {
  const data = transactionSchema.parse(await request.json());
  await assertOwnPaymentMethod(userId, data.paymentMethodId);

  const transaction = await prisma.transaction.create({
    data: {
      ...data,
      amount: data.amount, // already in cents
      date: new Date(data.date),
      userId,
    },
  });

  return NextResponse.json(transaction, { status: 201 });
});
