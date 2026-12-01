import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { prisma } from '@/lib/db';

/** As 5 transações mais recentes do usuário (valores em centavos, sempre positivos; o sinal vem de `type`). */
export const GET = route(async (_req, { userId }) => {
  const transactions = await prisma.transaction.findMany({
    where: { userId },
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    take: 5,
  });

  return NextResponse.json(transactions);
});
