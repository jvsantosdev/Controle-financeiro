import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { notFound, route } from '@/lib/api/route';
import { updatePaymentMethodSchema } from '@/lib/validation';

interface Context {
  params: Promise<{ id: string }>;
}

async function findOwnPaymentMethod(id: string, userId: string) {
  const paymentMethod = await prisma.paymentMethod.findFirst({ where: { id, userId } });
  if (!paymentMethod) throw notFound();
  return paymentMethod;
}

export const GET = route<Context>(async (_request, { params, userId }) => {
  const { id } = await params;
  return NextResponse.json(await findOwnPaymentMethod(id, userId));
});

export const PUT = route<Context>(async (request, { params, userId }) => {
  const { id } = await params;
  await findOwnPaymentMethod(id, userId);
  const data = updatePaymentMethodSchema.parse(await request.json());

  const updated = await prisma.paymentMethod.update({
    where: { id },
    data,
  });

  return NextResponse.json(updated);
});

export const DELETE = route<Context>(async (_request, { params, userId }) => {
  const { id } = await params;
  await findOwnPaymentMethod(id, userId);
  await prisma.paymentMethod.delete({ where: { id } });
  return NextResponse.json({ message: 'Método de pagamento excluído' });
});
