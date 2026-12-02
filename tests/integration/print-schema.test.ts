import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import { createUser, resetDb } from '../db';

describe('schema: horário da compra e leituras de print', () => {
  beforeEach(resetDb);

  it('guarda o horário da compra e as leituras de print', async () => {
    const user = await createUser();
    await prisma.transaction.create({
      data: {
        userId: user.id,
        description: 'Mercado',
        amount: 5000,
        date: new Date('2026-12-01T12:00:00Z'),
        category: 'Alimentação',
        type: 'EXPENSE',
        status: 'PAID',
        purchaseTime: '19:42',
      },
    });
    await prisma.printReading.create({ data: { userId: user.id } });

    const tx = await prisma.transaction.findFirst({ where: { userId: user.id } });
    const reading = await prisma.printReading.findFirst({ where: { userId: user.id } });
    expect(tx?.purchaseTime).toBe('19:42');
    expect(reading?.userId).toBe(user.id);
    expect(reading?.createdAt).toBeInstanceOf(Date);
  });

  it('transação sem horário continua válida', async () => {
    const user = await createUser();
    await prisma.transaction.create({
      data: {
        userId: user.id,
        description: 'Padaria',
        amount: 1200,
        date: new Date('2026-12-01T12:00:00Z'),
        category: 'Alimentação',
        type: 'EXPENSE',
        status: 'PAID',
      },
    });
    const tx = await prisma.transaction.findFirst({ where: { userId: user.id } });
    expect(tx?.purchaseTime).toBeNull();
  });
});
