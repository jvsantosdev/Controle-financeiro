import { AiUnavailableError, logAiError, mapGeminiError } from './errors';
import { generateReceiptJson, type ReceiptImage } from './gemini';
import { buildReceiptPrompt } from './prompt';

export { AiUnavailableError } from './errors';
export type { ReceiptImage } from './gemini';

/** Lê o print e devolve os itens crus (validados depois por buildPrintItems). */
export async function readReceiptImage(
  image: ReceiptImage,
  ctx: { categories: string[]; today: string },
): Promise<unknown[]> {
  let text: string;
  try {
    text = await generateReceiptJson(image, buildReceiptPrompt(ctx));
  } catch (err) {
    const mapped = mapGeminiError(err);
    // Erros já mapeados (AiUnavailableError) chegam sem causa original; só registra os crus.
    if (!(err instanceof AiUnavailableError)) logAiError(err, mapped.kind);
    throw mapped;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new AiUnavailableError('unreadable');
  }
  const items = (parsed as { items?: unknown } | null)?.items;
  if (!Array.isArray(items)) throw new AiUnavailableError('unreadable');
  return items;
}
