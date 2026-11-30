import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { notFound, route } from '@/lib/api/route';
import { assertOwnPaymentMethod } from '@/lib/api/ownership';
import { updateTransactionSchema } from '@/lib/validation';

interface Context {
  params: Promise<{ id: string }>;
}

async function findOwnTransaction(id: string, userId: string) {
  const transaction = await prisma.transaction.findFirst({ where: { id, userId } });
  if (!transaction) throw notFound();
  return transaction;
}

export const GET = route<Context>(async (_request, { params, userId }) => {
  const { id } = await params;
  const transaction = await prisma.transaction.findFirst({
    where: { id, userId },
    include: { paymentMethod: true },
  });
  if (!transaction) throw notFound();
  return NextResponse.json(transaction);
});

export const PUT = route<Context>(async (request, { params, userId }) => {
  const { id } = await params;
  const existing = await findOwnTransaction(id, userId);
  const data = updateTransactionSchema.parse(await request.json());
  await assertOwnPaymentMethod(userId, data.paymentMethodId);

  const transaction = await prisma.transaction.update({
    where: { id },
    data: {
      ...data,
      amount: data.amount !== undefined ? data.amount : existing.amount,
      date: data.date ? new Date(data.date) : existing.date,
    },
  });

  return NextResponse.json(transaction);
});

export const DELETE = route<Context>(async (_request, { params, userId }) => {
  const { id } = await params;
  await findOwnTransaction(id, userId);
  await prisma.transaction.delete({ where: { id } });
  return NextResponse.json({ message: 'Transação excluída' });
});
