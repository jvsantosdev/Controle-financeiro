import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '@/lib/db';
import { createUser, resetDb } from '../db';
import { actAs } from '../auth';

vi.mock('@/lib/ai', async () => {
  const actual = await vi.importActual<typeof import('@/lib/ai')>('@/lib/ai');
  return { ...actual, readReceiptImage: vi.fn() };
});

import { AiUnavailableError, readReceiptImage } from '@/lib/ai';
import * as importPrint from '@/app/api/import/print/route';

const noParams = { params: Promise.resolve({}) };
const mockRead = vi.mocked(readReceiptImage);

const item = (over: Record<string, unknown> = {}) => ({
  description: 'Padaria Estrela',
  amount: 12.5,
  day: 10,
  month: 11,
  year: 2026,
  time: '08:30',
  kind: 'EXPENSE',
  category: 'Mercado',
  installment: null,
  ...over,
});

function printRequest(file?: File): NextRequest {
  const form = new FormData();
  if (file) form.append('file', file);
  return new NextRequest('http://localhost:3000/api/import/print', { method: 'POST', body: form });
}
const png = () => new File([new Uint8Array([1, 2, 3])], 'print.png', { type: 'image/png' });

describe('POST /api/import/print', () => {
  const originalKey = process.env.GEMINI_API_KEY;
  beforeEach(async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    await resetDb();
    mockRead.mockReset();
  });

  afterEach(() => {
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
  });

  async function setup() {
    const user = await createUser();
    actAs(user.id);
    return user;
  }
  const readings = (userId: string) => prisma.printReading.count({ where: { userId } });

  it('sem sessão → 401', async () => {
    actAs(null);
    const res = await importPrint.POST(printRequest(png()), noParams);
    expect(res.status).toBe(401);
  });

  it('arquivo .gif → 400 sem consumir o limite', async () => {
    const u = await setup();
    const gif = new File([new Uint8Array([1])], 'a.gif', { type: 'image/gif' });
    const res = await importPrint.POST(printRequest(gif), noParams);
    expect(res.status).toBe(400);
    expect(await readings(u.id)).toBe(0);
    expect(mockRead).not.toHaveBeenCalled();
  });

  it('sem arquivo → 400 sem consumir o limite', async () => {
    const u = await setup();
    const res = await importPrint.POST(printRequest(), noParams);
    expect(res.status).toBe(400);
    expect(await readings(u.id)).toBe(0);
  });

  it('arquivo acima de 4 MB → 400 sem consumir o limite', async () => {
    const u = await setup();
    const big = new File([new Uint8Array(4 * 1024 * 1024 + 1)], 'big.png', { type: 'image/png' });
    const res = await importPrint.POST(printRequest(big), noParams);
    expect(res.status).toBe(400);
    expect(await readings(u.id)).toBe(0);
  });

  it('leitura válida devolve itens, categorias do usuário e não grava transações', async () => {
    const u = await setup();
    await prisma.transaction.create({
      data: { userId: u.id, description: 'Antigo', amount: 100, date: new Date('2026-10-01T12:00:00Z'), category: 'Mercado', type: 'EXPENSE', status: 'PAID' },
    });
    await prisma.budget.create({ data: { userId: u.id, category: 'Lazer', limit: 10000, month: new Date('2026-11-01T00:00:00Z') } });
    mockRead.mockResolvedValue([item(), item({ description: 'Cinema', amount: 40, category: 'Diversão', time: null })]);

    const res = await importPrint.POST(printRequest(png()), noParams);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.remainingToday).toBe(19);
    expect(body.categories).toEqual(['Lazer', 'Mercado']);
    expect(body.warnings).toEqual([]);
    expect(body.items).toHaveLength(2);
    expect(body.items[0]).toMatchObject({ description: 'Padaria Estrela', amount: 1250, date: '2026-11-10', category: 'Mercado', duplicate: false });
    expect(await prisma.transaction.count({ where: { userId: u.id } })).toBe(1);
  });

  it('gasto existente volta duplicate e pagamento de fatura volta ignored', async () => {
    const u = await setup();
    await prisma.transaction.create({
      data: { userId: u.id, description: 'Padaria Estrela', amount: 1250, date: new Date('2026-11-10T12:00:00Z'), category: 'Mercado', type: 'EXPENSE', status: 'PAID' },
    });
    mockRead.mockResolvedValue([item(), item({ description: 'Pagamento fatura', amount: 900, kind: 'BILL_PAYMENT', category: 'Outros' })]);
    const body = await (await importPrint.POST(printRequest(png()), noParams)).json();
    expect(body.items[0].duplicate).toBe(true);
    expect(body.items[1]).toMatchObject({ ignored: 'BILL_PAYMENT', duplicate: false });
  });

  it('ler, confirmar gravando e ler de novo marca tudo como duplicate', async () => {
    const u = await setup();
    mockRead.mockResolvedValue([item(), item({ description: 'Cinema', amount: 40, time: null, category: 'Lazer' })]);
    const first = await (await importPrint.POST(printRequest(png()), noParams)).json();
    expect(first.items.map((i: { duplicate: boolean }) => i.duplicate)).toEqual([false, false]);

    for (const i of first.items) {
      await prisma.transaction.create({
        data: {
          userId: u.id,
          description: i.description,
          amount: i.amount,
          date: new Date(`${i.date}T12:00:00Z`),
          purchaseTime: i.time,
          category: i.category,
          type: i.type,
          status: 'PAID',
        },
      });
    }
    const second = await (await importPrint.POST(printRequest(png()), noParams)).json();
    expect(second.items.map((i: { duplicate: boolean }) => i.duplicate)).toEqual([true, true]);
  });

  it('IA devolve [] → 422 e a leitura fica consumida', async () => {
    const u = await setup();
    mockRead.mockResolvedValue([]);
    const res = await importPrint.POST(printRequest(png()), noParams);
    expect(res.status).toBe(422);
    expect((await res.json()).error).toContain('Não encontrei nenhum gasto');
    expect(await readings(u.id)).toBe(1);
  });

  it.each([
    ['quota', 503],
    ['config', 503],
    ['timeout', 504],
    ['unreadable', 422],
  ] as const)('IA com falha %s → %i', async (kind, status) => {
    await setup();
    mockRead.mockRejectedValue(new AiUnavailableError(kind));
    const res = await importPrint.POST(printRequest(png()), noParams);
    expect(res.status).toBe(status);
    expect(typeof (await res.json()).error).toBe('string');
  });

  it('21ª leitura → 429', async () => {
    const u = await setup();
    await prisma.printReading.createMany({ data: Array.from({ length: 20 }, () => ({ userId: u.id })) });
    mockRead.mockResolvedValue([item()]);
    const res = await importPrint.POST(printRequest(png()), noParams);
    expect(res.status).toBe(429);
    expect(mockRead).not.toHaveBeenCalled();
  });

  it('transação idêntica de outro usuário não marca duplicate', async () => {
    const other = await createUser();
    await prisma.transaction.create({
      data: { userId: other.id, description: 'Padaria Estrela', amount: 1250, date: new Date('2026-11-10T12:00:00Z'), category: 'Mercado', type: 'EXPENSE', status: 'PAID' },
    });
    await setup();
    mockRead.mockResolvedValue([item()]);
    const body = await (await importPrint.POST(printRequest(png()), noParams)).json();
    expect(body.items[0].duplicate).toBe(false);
    expect(body.categories).not.toContain('Mercado');
  });

  it('sem GEMINI_API_KEY → 503 sem consumir o limite', async () => {
    const u = await setup();
    delete process.env.GEMINI_API_KEY;
    const res = await importPrint.POST(printRequest(png()), noParams);
    expect(res.status).toBe(503);
    expect((await res.json()).error).toBe('A leitura de prints não está configurada.');
    expect(await readings(u.id)).toBe(0);
    expect(mockRead).not.toHaveBeenCalled();
  });

  it('corpo que não é multipart → 400', async () => {
    await setup();
    const req = new NextRequest('http://localhost:3000/api/import/print', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    });
    const res = await importPrint.POST(req, noParams);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('Envie a imagem em um formulário (multipart).');
  });
});
