import { readFileSync } from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import { createUser, resetDb } from '../db';
import { actAs } from '../auth';

import * as importCsv from '@/app/api/import/csv/route';

const noParams = { params: Promise.resolve({}) };

function csvRequest(fixtureName: string, preview = false): NextRequest {
  const bytes = readFileSync(path.resolve(import.meta.dirname, '../fixtures', fixtureName));
  const form = new FormData();
  form.append('file', new File([bytes], fixtureName, { type: 'text/csv' }));
  const url = `http://localhost:3000/api/import/csv${preview ? '?preview=true' : ''}`;
  return new NextRequest(url, { method: 'POST', body: form });
}

describe('importação de CSV', () => {
  beforeEach(resetDb);

  async function seed() {
    const a = await createUser();
    const b = await createUser();
    const methodA = await prisma.paymentMethod.create({ data: { userId: a.id, type: 'PIX', name: 'Pix do A' } });
    await prisma.paymentMethod.create({ data: { userId: b.id, type: 'PIX', name: 'Pix do A' } });
    await prisma.transaction.create({
      data: {
        userId: b.id,
        description: 'Do B',
        amount: 100,
        date: new Date('2026-11-01T12:00:00Z'),
        category: 'Outros',
        type: 'EXPENSE',
        status: 'PAID',
      },
    });
    return { a, b, methodA };
  }

  it('fixture válido grava N transações do usuário A e não toca em B', async () => {
    const { a, b, methodA } = await seed();
    actAs(a.id);
    const res = await importCsv.POST(csvRequest('padrao.csv'), noParams);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ importedCount: 3 });

    const txA = await prisma.transaction.findMany({ where: { userId: a.id }, orderBy: { date: 'asc' } });
    expect(txA).toHaveLength(3);
    expect(txA.map((t) => [t.description, t.amount, t.type, t.category])).toEqual([
      ['Almoço', 3550, 'EXPENSE', 'Alimentação'],
      ['Salário', 250000, 'INCOME', 'Renda'],
      ['Mercado, semana', 18075, 'EXPENSE', 'Mercado'],
    ]);
    // Método casado pelo nome entre os métodos do próprio A (nunca o homônimo de B).
    expect(txA[0].paymentMethodId).toBe(methodA.id);
    expect(txA[2].paymentMethodId).toBeNull();

    const txB = await prisma.transaction.findMany({ where: { userId: b.id } });
    expect(txB.map((t) => t.description)).toEqual(['Do B']);
  });

  it('fixture do Excel PT-BR (;, BOM, negativos) é importado', async () => {
    const { a } = await seed();
    actAs(a.id);
    const res = await importCsv.POST(csvRequest('excel-ptbr.csv'), noParams);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ importedCount: 3 });
    expect(await prisma.transaction.count({ where: { userId: a.id } })).toBe(3);
  });

  it('CSV do Excel PT-BR em Windows-1252 (padrão do "CSV separado por vírgulas") é importado com acentos', async () => {
    const { a } = await seed();
    actAs(a.id);
    const res = await importCsv.POST(csvRequest('excel-ptbr-cp1252.csv'), noParams);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ importedCount: 3 });

    const txA = await prisma.transaction.findMany({ where: { userId: a.id }, orderBy: { date: 'asc' } });
    expect(txA.map((t) => [t.description, t.amount, t.type, t.category, t.status])).toEqual([
      ['Pão de açúcar', 8730, 'EXPENSE', 'Alimentação', 'PAID'],
      ['Salário', 320000, 'INCOME', 'Renda', 'PAID'],
      ['Farmácia São João', 4590, 'EXPENSE', 'Saúde', 'PENDING'],
    ]);
  });

  it('fixture com uma linha inválida → 400 e zero gravadas', async () => {
    const { a } = await seed();
    actAs(a.id);
    const res = await importCsv.POST(csvRequest('data-invalida.csv'), noParams);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.errors).toEqual([{ row: 3, message: 'Data inválida: "31/02/2026"' }]);
    expect(await prisma.transaction.count({ where: { userId: a.id } })).toBe(0);
  });

  it('preview=true não grava e devolve linhas, erros e avisos', async () => {
    const { a } = await seed();
    actAs(a.id);
    const res = await importCsv.POST(csvRequest('padrao.csv', true), noParams);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.rows).toHaveLength(3);
    expect(body.errors).toEqual([]);
    expect(body.warnings).toEqual([
      { row: 4, message: 'Método de pagamento "Cartão Inexistente" não encontrado; a transação fica sem método' },
    ]);
    expect(await prisma.transaction.count({ where: { userId: a.id } })).toBe(0);
  });
});
