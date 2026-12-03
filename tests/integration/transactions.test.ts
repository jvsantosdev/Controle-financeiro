import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import { createUser, resetDb } from '../db';
import { actAs } from '../auth';
import { jsonRequest } from '../request';

import * as transactions from '@/app/api/transactions/route';
import * as transactionById from '@/app/api/transactions/[id]/route';

const noParams = { params: Promise.resolve({}) };
const idCtx = (id: string) => ({ params: Promise.resolve({ id }) });

const baseBody = {
  description: 'Almoço',
  amount: 4500,
  date: '2026-11-10T00:00:00.000Z',
  category: 'Alimentação',
  type: 'EXPENSE',
};

describe('método de pagamento nas transações', () => {
  beforeEach(resetDb);

  async function seed() {
    const a = await createUser();
    const b = await createUser();
    const methodA = await prisma.paymentMethod.create({ data: { userId: a.id, type: 'PIX', name: 'Pix do A' } });
    const methodB = await prisma.paymentMethod.create({ data: { userId: b.id, type: 'PIX', name: 'Pix do B' } });
    return { a, b, methodA, methodB };
  }

  it('POST com método de outro usuário → 400 e nada é gravado', async () => {
    const { a, methodB } = await seed();
    actAs(a.id);
    const res = await transactions.POST(
      jsonRequest('POST', '/api/transactions', { ...baseBody, paymentMethodId: methodB.id }),
      noParams,
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'Método de pagamento inválido' });
    expect(await prisma.transaction.count()).toBe(0);
  });

  it('POST com paymentMethodId vazio (formulário sem método) → 201 e método nulo', async () => {
    const { a } = await seed();
    actAs(a.id);
    const res = await transactions.POST(
      jsonRequest('POST', '/api/transactions', { ...baseBody, paymentMethodId: '' }),
      noParams,
    );
    expect(res.status).toBe(201);
    const saved = await prisma.transaction.findFirstOrThrow();
    expect(saved.paymentMethodId).toBeNull();
  });

  it('PUT com paymentMethodId vazio tira o método; sem o campo, mantém', async () => {
    const { a, methodA } = await seed();
    actAs(a.id);
    const tx = await prisma.transaction.create({
      data: {
        userId: a.id,
        description: 'Almoço',
        amount: 4500,
        date: new Date('2026-11-10T12:00:00.000Z'),
        category: 'Alimentação',
        type: 'EXPENSE',
        status: 'PAID',
        paymentMethodId: methodA.id,
      },
    });
    const put = (body: object) =>
      transactionById.PUT(jsonRequest('PUT', `/api/transactions/${tx.id}`, body), idCtx(tx.id));
    const saved = () => prisma.transaction.findUniqueOrThrow({ where: { id: tx.id } });

    expect((await put({ description: 'Jantar' })).status).toBe(200);
    expect((await saved()).paymentMethodId).toBe(methodA.id);

    expect((await put({ paymentMethodId: '' })).status).toBe(200);
    expect((await saved()).paymentMethodId).toBeNull();
  });

  it('POST com o próprio método → 201', async () => {
    const { a, methodA } = await seed();
    actAs(a.id);
    const res = await transactions.POST(
      jsonRequest('POST', '/api/transactions', { ...baseBody, paymentMethodId: methodA.id }),
      noParams,
    );
    expect(res.status).toBe(201);
    expect((await res.json()).paymentMethodId).toBe(methodA.id);
  });

  it('POST sem método → 201', async () => {
    const { a } = await seed();
    actAs(a.id);
    const res = await transactions.POST(jsonRequest('POST', '/api/transactions', baseBody), noParams);
    expect(res.status).toBe(201);
  });

  it('PUT trocando para o método de outro usuário → 400 e nada muda', async () => {
    const { a, methodA, methodB } = await seed();
    const tx = await prisma.transaction.create({
      data: {
        userId: a.id,
        description: 'Almoço',
        amount: 4500,
        date: new Date('2026-11-10T00:00:00Z'),
        category: 'Alimentação',
        type: 'EXPENSE',
        status: 'PAID',
        paymentMethodId: methodA.id,
      },
    });
    actAs(a.id);
    const res = await transactionById.PUT(
      jsonRequest('PUT', `/api/transactions/${tx.id}`, { paymentMethodId: methodB.id }),
      idCtx(tx.id),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'Método de pagamento inválido' });
    expect((await prisma.transaction.findUnique({ where: { id: tx.id } }))?.paymentMethodId).toBe(methodA.id);
  });
});
