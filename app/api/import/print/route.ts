import { NextResponse } from 'next/server';
import { AiUnavailableError, readReceiptImage, type ReceiptImage } from '@/lib/ai';
import { badRequest, HttpError, route } from '@/lib/api/route';
import { consumePrintReading } from '@/lib/api/print-quota';
import { prisma } from '@/lib/db';
import { collectCategories } from '@/lib/finance/categories';
import { todayInputSP } from '@/lib/finance/dates';
import { markDuplicates } from '@/lib/finance/duplicates';
import { buildPrintItems } from '@/lib/finance/print';

export const maxDuration = 60;

const MAX_BYTES = 4 * 1024 * 1024;
const MIME_TYPES: ReceiptImage['mimeType'][] = ['image/png', 'image/jpeg', 'image/webp'];

function aiError(err: unknown): unknown {
  if (!(err instanceof AiUnavailableError)) return err;
  switch (err.kind) {
    case 'quota':
      return new HttpError(
        503,
        'A leitura de prints está indisponível no momento (limite ou instabilidade do serviço de IA). Tente novamente em instantes.',
      );
    case 'config':
      return new HttpError(503, 'A leitura de prints não está configurada.');
    case 'timeout':
      return new HttpError(504, 'A leitura do print demorou demais. Tente novamente.');
    default:
      return new HttpError(422, 'Não consegui ler esse print. Tente uma imagem mais nítida.');
  }
}

/**
 * POST /api/import/print (multipart, campo `file`: PNG/JPEG/WEBP até 4 MB).
 * Lê o print com IA e devolve os itens para conferência; nunca grava transações.
 */
export const POST = route(async (request, { userId }) => {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    throw badRequest('Envie a imagem em um formulário (multipart).');
  }
  const file = formData.get('file');
  if (!file || typeof file === 'string') throw badRequest('Nenhum arquivo enviado');
  const mimeType = MIME_TYPES.find((t) => t === file.type);
  if (!mimeType) throw badRequest('O arquivo precisa ser uma imagem PNG, JPEG ou WEBP');
  if (file.size > MAX_BYTES) throw badRequest('A imagem é grande demais (máximo de 4 MB)');

  if (!process.env.GEMINI_API_KEY) throw new HttpError(503, 'A leitura de prints não está configurada.');

  const { remainingToday } = await consumePrintReading(userId);

  const [txCategories, budgetCategories] = await Promise.all([
    prisma.transaction.findMany({ where: { userId }, distinct: ['category'], select: { category: true } }),
    prisma.budget.findMany({ where: { userId }, distinct: ['category'], select: { category: true } }),
  ]);
  const categories = collectCategories([
    ...txCategories.map((t) => t.category),
    ...budgetCategories.map((b) => b.category),
  ]);
  const today = todayInputSP();

  let rawItems: unknown[];
  try {
    rawItems = await readReceiptImage(
      { bytes: new Uint8Array(await file.arrayBuffer()), mimeType },
      { categories, today },
    );
  } catch (err) {
    throw aiError(err);
  }

  const { items, warnings } = buildPrintItems(rawItems, { today, categories });
  if (items.length === 0) {
    throw new HttpError(422, 'Não encontrei nenhum gasto nesse print. Tente uma imagem mais nítida.');
  }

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
  const duplicates = markDuplicates(items, existing);

  return NextResponse.json({
    items: items.map((item, i) => ({ ...item, duplicate: duplicates[i] })),
    warnings,
    categories,
    remainingToday,
  });
});
