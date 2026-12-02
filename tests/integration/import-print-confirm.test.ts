import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import { createUser, resetDb } from '../db';
import { actAs } from '../auth';
import { jsonRequest } from '../request';

import * as confirm from '@/app/api/import/print/confirm/route';

const noParams = { params: Promise.resolve({}) };

const item = {
  description: 'Padaria Pão Quente',
  amount: 1250,
  date: '2026-11-10',
  time: '08:30',
  type: 'EXPENSE',
  category: 'alimentação',
  status: 'PAID',
};

const post = (body: unknown) => confirm.POST(jsonRequest('POST', '/api/import/print/confirm', body), noParams);

describe('POST /api/import/print/confirm', () => {
  beforeEach(resetDb);

  it('sem sessão → 401', async () => {
    const res = await post({ items: [item] });
    expect(res.status).toBe(401);
  });

  it('grava os itens do usuário com data ao meio-dia UTC, horário, categoria normalizada e status', async () => {
    const a = await createUser();
    const method = await prisma.paymentMethod.create({ data: { userId: a.id, type: 'PIX', name: 'Pix' } });
    actAs(a.id);
    const res = await post({
      items: [
        { ...item, paymentMethodId: method.id },
        { ...item, description: 'Mercado', amount: 5000, time: null, status: 'PENDING' },
      ],
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ importedCount: 2, skippedDuplicates: 0 });
    expect(body.message).toBe('2 transações importadas.');

    const txs = await prisma.transaction.findMany({ where: { userId: a.id }, orderBy: { amount: 'asc' } });
    expect(txs).toHaveLength(2);
    expect(txs[0]).toMatchObject({
      description: 'Padaria Pão Quente',
      amount: 1250,
      category: 'Alimentação',
      purchaseTime: '08:30',
      status: 'PAID',
      type: 'EXPENSE',
      paymentMethodId: method.id,
    });
    expect(txs[0].date.toISOString()).toBe('2026-11-10T12:00:00.000Z');
    expect(txs[1]).toMatchObject({ purchaseTime: null, status: 'PENDING', paymentMethodId: null });
  });

  it('repetido sem force é descartado; com force grava', async () => {
    const a = await createUser();
    await prisma.transaction.create({
      data: {
        userId: a.id,
        description: 'Padaria Pão Quente',
        amount: 1250,
        date: new Date('2026-11-10T12:00:00Z'),
        purchaseTime: '08:30',
        category: 'Alimentação',
        type: 'EXPENSE',
        status: 'PAID',
      },
    });
    actAs(a.id);
    let res = await post({ items: [item] });
    expect(await res.json()).toMatchObject({ importedCount: 0, skippedDuplicates: 1 });
    expect(await prisma.transaction.count({ where: { userId: a.id } })).toBe(1);

    res = await post({ items: [{ ...item, force: true }] });
    expect(await res.json()).toMatchObject({ importedCount: 1, skippedDuplicates: 0 });
    expect(await prisma.transaction.count({ where: { userId: a.id } })).toBe(2);
  });

  it('item igual a outro da mesma lista é descartado sem force', async () => {
    const a = await createUser();
    actAs(a.id);
    const res = await post({ items: [item, { ...item }] });
    const body = await res.json();
    expect(body).toMatchObject({ importedCount: 1, skippedDuplicates: 1 });
    expect(body.message).toContain('1 transação importada');
    expect(body.message).toContain('1');
    expect(await prisma.transaction.count({ where: { userId: a.id } })).toBe(1);

    const res2 = await post({ items: [{ ...item, description: 'Outro lugar', amount: 999 }, { ...item, description: 'Outro lugar', amount: 999, force: true }] });
    expect(await res2.json()).toMatchObject({ importedCount: 2, skippedDuplicates: 0 });
  });

  it('transação criada entre a leitura e a confirmação também barra', async () => {
    const a = await createUser();
    actAs(a.id);
    await prisma.transaction.create({
      data: {
        userId: a.id,
        description: 'Padaria Pão Quente',
        amount: 1250,
        date: new Date('2026-11-10T12:00:00Z'),
        category: 'Outros',
        type: 'EXPENSE',
        status: 'PAID',
      },
    });
    const res = await post({ items: [item] });
    expect(await res.json()).toMatchObject({ importedCount: 0, skippedDuplicates: 1 });
  });

  it('duplicata de outro usuário não barra', async () => {
    const a = await createUser();
    const b = await createUser();
    await prisma.transaction.create({
      data: {
        userId: b.id,
        description: 'Padaria Pão Quente',
        amount: 1250,
        date: new Date('2026-11-10T12:00:00Z'),
        category: 'Outros',
        type: 'EXPENSE',
        status: 'PAID',
      },
    });
    actAs(a.id);
    const res = await post({ items: [item] });
    expect(await res.json()).toMatchObject({ importedCount: 1, skippedDuplicates: 0 });
  });

  it('método de pagamento de outro usuário → 400 e nada gravado', async () => {
    const a = await createUser();
    const b = await createUser();
    const methodB = await prisma.paymentMethod.create({ data: { userId: b.id, type: 'PIX', name: 'Pix B' } });
    actAs(a.id);
    const res = await post({ items: [{ ...item, description: 'Ok' }, { ...item, paymentMethodId: methodB.id }] });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'Método de pagamento inválido' });
    expect(await prisma.transaction.count()).toBe(0);
  });

  it('validação: lista vazia, mais de 200 itens e data inexistente → 400', async () => {
    const a = await createUser();
    actAs(a.id);
    expect((await post({ items: [] })).status).toBe(400);
    const many = Array.from({ length: 201 }, (_, i) => ({ ...item, amount: i + 1 }));
    expect((await post({ items: many })).status).toBe(400);
    expect((await post({ items: [{ ...item, date: '2026-02-31' }] })).status).toBe(400);
    expect(await prisma.transaction.count()).toBe(0);
  });

  it('tudo ou nada: um item inválido impede qualquer gravação', async () => {
    const a = await createUser();
    actAs(a.id);
    const res = await post({ items: [item, { ...item, description: 'Outro', amount: 0 }] });
    expect(res.status).toBe(400);
    expect(await prisma.transaction.count()).toBe(0);
  });

  it('valor acima do Int4 → 400 e nada é gravado', async () => {
    const a = await createUser();
    actAs(a.id);
    const res = await post({ items: [{ ...item, amount: 2147483648 }] });
    expect(res.status).toBe(400);
    expect(await prisma.transaction.count({ where: { userId: a.id } })).toBe(0);
  });

  it('descrição com 201 caracteres → 400', async () => {
    const a = await createUser();
    actAs(a.id);
    const res = await post({ items: [{ ...item, description: 'x'.repeat(201) }] });
    expect(res.status).toBe(400);
    expect(await prisma.transaction.count({ where: { userId: a.id } })).toBe(0);
  });
});
