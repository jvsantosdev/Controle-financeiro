import { prisma } from '@/lib/db';
import { dayRangeSP } from '@/lib/finance/dates';
import { HttpError } from '@/lib/api/route';

export const PRINT_USER_DAILY_LIMIT = 20;
const DEFAULT_GLOBAL_LIMIT = 200;

/** Teto diário de leituras somando todos os usuários (`PRINT_DAILY_GLOBAL_LIMIT`, padrão 200). */
export function printGlobalDailyLimit(env: NodeJS.ProcessEnv = process.env): number {
  const n = Number(env.PRINT_DAILY_GLOBAL_LIMIT);
  return Number.isInteger(n) && n > 0 ? n : DEFAULT_GLOBAL_LIMIT;
}

/** Registra uma leitura de print, ou lança 429 se o limite do usuário ou o teto geral do dia (Brasília) acabou. */
export async function consumePrintReading(
  userId: string,
  now: Date = new Date(),
): Promise<{ remainingToday: number }> {
  const { start, end } = dayRangeSP(now);
  const today = { gte: start, lt: end };

  const userCount = await prisma.printReading.count({ where: { userId, createdAt: today } });
  if (userCount >= PRINT_USER_DAILY_LIMIT) {
    throw new HttpError(429, `Você atingiu o limite de ${PRINT_USER_DAILY_LIMIT} prints hoje. Tente amanhã.`);
  }
  const globalCount = await prisma.printReading.count({ where: { createdAt: today } });
  if (globalCount >= printGlobalDailyLimit()) {
    throw new HttpError(429, 'A leitura de prints atingiu o limite de hoje. Tente amanhã.');
  }

  await prisma.printReading.create({ data: { userId, createdAt: now } });
  return { remainingToday: PRINT_USER_DAILY_LIMIT - userCount - 1 };
}
