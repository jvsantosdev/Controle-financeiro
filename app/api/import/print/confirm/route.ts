import { NextResponse } from 'next/server';
import { assertOwnPaymentMethod } from '@/lib/api/ownership';
import { route } from '@/lib/api/route';
import { prisma } from '@/lib/db';
import { dateInputToISO } from '@/lib/finance/dates';
import { markDuplicates } from '@/lib/finance/duplicates';
import { printConfirmSchema } from '@/lib/validation';

/**
 * POST /api/import/print/confirm
 * Recebe os itens conferidos pelo usuário, revalida duplicatas no banco e grava tudo ou nada.
 */
export const POST = route(async (request, { userId }) => {
  const { items } = printConfirmSchema.parse(await request.json());

  const methodIds = [...new Set(items.map((i) => i.paymentMethodId).filter((id): id is string => !!id))];
  for (const id of methodIds) await assertOwnPaymentMethod(userId, id);

  const dates = items.map((i) => i.date).sort();
  const existing = await prisma.transaction.findMany({
    where: {
      userId,
      date: {
        gte: new Date(`${dates[0]}T00:00:00.000Z`),
        lt: new Date(new Date(`${dates[dates.length - 1]}T00:00:00.000Z`).getTime() + 24 * 3_600_000),
      },
    },
    select: { description: true, amount: true, date: true, purchaseTime: true },
  });
  const duplicates = markDuplicates(
    items.map((i) => ({ description: i.description, amount: i.amount, date: i.date, time: i.time ?? null })),
    existing,
  );

  const toImport = items.filter((item, i) => !duplicates[i] || item.force);
  const skippedDuplicates = items.length - toImport.length;

  const [{ count }] = await prisma.$transaction([
    prisma.transaction.createMany({
      data: toImport.map((i) => ({
        userId,
        description: i.description,
        amount: i.amount,
        date: new Date(dateInputToISO(i.date)),
        purchaseTime: i.time ?? null,
        type: i.type,
        category: i.category,
        status: i.status,
        paymentMethodId: i.paymentMethodId || null,
      })),
    }),
  ]);

  let message = `${count} ${count === 1 ? 'transação importada' : 'transações importadas'}.`;
  if (skippedDuplicates > 0) {
    message += ` ${skippedDuplicates} ${skippedDuplicates === 1 ? 'repetida foi ignorada' : 'repetidas foram ignoradas'}.`;
  }
  return NextResponse.json({ importedCount: count, skippedDuplicates, message });
});
