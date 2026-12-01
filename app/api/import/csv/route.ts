import { NextResponse } from 'next/server';
import { badRequest, route } from '@/lib/api/route';
import { prisma } from '@/lib/db';
import { parseTransactionsCsv } from '@/lib/finance/csv';

/**
 * UTF-8 (com ou sem BOM) ou, se os bytes não forem UTF-8 válido, Windows-1252:
 * o padrão do "CSV (separado por vírgulas)" do Excel em português.
 */
function decodeCsv(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

/**
 * POST /api/import/csv (multipart, campo `file`).
 * `?preview=true` só valida (nunca grava); sem ele, grava tudo numa transação
 * ou nada, se houver qualquer erro.
 */
export const POST = route(async (request, { userId }) => {
  const preview = new URL(request.url).searchParams.get('preview') === 'true';

  const formData = await request.formData();
  const file = formData.get('file');
  if (!file || typeof file === 'string') throw badRequest('Nenhum arquivo enviado');
  if (!file.name.toLowerCase().endsWith('.csv')) throw badRequest('O arquivo precisa ser um CSV');

  const methods = await prisma.paymentMethod.findMany({
    where: { userId },
    select: { id: true, name: true, createdAt: true },
  });
  const { rows, errors, warnings } = parseTransactionsCsv(decodeCsv(await file.arrayBuffer()), methods);

  if (rows.length === 0 && errors.length === 0) {
    throw badRequest('O CSV está vazio ou não tem linhas válidas');
  }

  const invalidRows = new Set(errors.map((e) => e.row)).size;

  if (preview) {
    return NextResponse.json({
      preview: true,
      totalRows: rows.length + invalidRows,
      validRows: rows.length,
      invalidRows,
      rows: rows.slice(0, 10),
      errors,
      warnings,
    });
  }

  if (errors.length > 0) {
    return NextResponse.json(
      { error: 'O CSV tem erros; nenhuma transação foi importada', errors, warnings },
      { status: 400 },
    );
  }

  const [{ count }] = await prisma.$transaction([
    prisma.transaction.createMany({
      data: rows.map(({ row: _row, ...data }) => ({ ...data, userId })),
    }),
  ]);

  return NextResponse.json({
    importedCount: count,
    message: `${count} transações importadas com sucesso.`,
  });
});
