import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { prisma } from '@/lib/db';
import { categoryDistribution, incomeExpenseSeries, summarize, type TxLite } from '@/lib/finance/dashboard';

export const GET = route(async (_req, { userId }) => {
  const [rows, paymentMethodsCount] = await Promise.all([
    prisma.transaction.findMany({
      where: { userId },
      select: {
        amount: true,
        type: true,
        status: true,
        date: true,
        category: true,
        paymentMethod: { select: { type: true } },
      },
    }),
    prisma.paymentMethod.count({ where: { userId } }),
  ]);

  const txs: TxLite[] = rows.map(({ paymentMethod, ...t }) => ({
    ...t,
    paymentMethodType: paymentMethod?.type ?? null,
  }));
  const now = new Date();

  return NextResponse.json({
    summary: summarize(txs, now, paymentMethodsCount),
    incomeExpense: incomeExpenseSeries(txs, now),
    categories: categoryDistribution(txs, now),
  });
});
