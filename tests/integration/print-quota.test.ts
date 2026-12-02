import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import { createUser, resetDb } from '../db';
import { consumePrintReading, PRINT_USER_DAILY_LIMIT, printGlobalDailyLimit } from '@/lib/api/print-quota';

const NOW = new Date('2026-12-02T15:00:00Z'); // 12:00 em Brasília
const YESTERDAY = new Date('2026-12-02T02:00:00Z'); // ainda dia 1 em Brasília

describe('limite diário de leituras de print', () => {
  const original = process.env.PRINT_DAILY_GLOBAL_LIMIT;
  beforeEach(resetDb);
  afterEach(() => {
    if (original === undefined) delete process.env.PRINT_DAILY_GLOBAL_LIMIT;
    else process.env.PRINT_DAILY_GLOBAL_LIMIT = original;
  });

  it('padrão do teto geral é 200 e lê a variável de ambiente', () => {
    expect(PRINT_USER_DAILY_LIMIT).toBe(20);
    expect(printGlobalDailyLimit({} as NodeJS.ProcessEnv)).toBe(200);
    expect(printGlobalDailyLimit({ PRINT_DAILY_GLOBAL_LIMIT: '5' } as unknown as NodeJS.ProcessEnv)).toBe(5);
  });

  it('20 passam e a 21ª dá 429; a 1ª sobra 19', async () => {
    const u = await createUser();
    const first = await consumePrintReading(u.id, NOW);
    expect(first.remainingToday).toBe(19);
    for (let i = 1; i < 20; i++) await consumePrintReading(u.id, NOW);
    await expect(consumePrintReading(u.id, NOW)).rejects.toMatchObject({
      status: 429,
      message: 'Você já leu 20 prints hoje. Tente amanhã.',
    });
    expect(await prisma.printReading.count()).toBe(20);
  });

  it('leitura de ontem não conta e outro usuário não é afetado', async () => {
    const a = await createUser();
    const b = await createUser();
    await prisma.printReading.createMany({
      data: Array.from({ length: 20 }, () => ({ userId: a.id, createdAt: YESTERDAY })),
    });
    expect((await consumePrintReading(a.id, NOW)).remainingToday).toBe(19);
    for (let i = 0; i < 19; i++) await consumePrintReading(a.id, NOW);
    await expect(consumePrintReading(a.id, NOW)).rejects.toMatchObject({ status: 429 });
    expect((await consumePrintReading(b.id, NOW)).remainingToday).toBe(19);
  });

  it('teto geral: a terceira leitura de qualquer usuário dá 429; outro dia não conta', async () => {
    process.env.PRINT_DAILY_GLOBAL_LIMIT = '2';
    const a = await createUser();
    const b = await createUser();
    await prisma.printReading.create({ data: { userId: a.id, createdAt: YESTERDAY } });
    await consumePrintReading(a.id, NOW);
    await consumePrintReading(b.id, NOW);
    const msg = 'A leitura de prints atingiu o limite de hoje. Tente amanhã.';
    await expect(consumePrintReading(a.id, NOW)).rejects.toMatchObject({ status: 429, message: msg });
    await expect(consumePrintReading(b.id, NOW)).rejects.toMatchObject({ status: 429, message: msg });
    expect(await prisma.printReading.count()).toBe(3); // 1 de ontem + 2 de hoje; as rejeitadas não gravam
  });
});
