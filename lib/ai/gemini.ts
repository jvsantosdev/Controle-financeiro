import { GoogleGenAI } from '@google/genai';
import { AiUnavailableError, mapGeminiError } from './errors';

export type ReceiptImage = {
  bytes: Uint8Array;
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
};

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const TIMEOUT_MS = 45_000;

const itemSchema = {
  type: 'object',
  properties: {
    description: { type: 'string' },
    amount: { type: 'number' },
    day: { type: 'integer' },
    month: { type: 'integer' },
    year: { type: ['integer', 'null'] },
    time: { type: ['string', 'null'] },
    kind: { type: 'string', enum: ['EXPENSE', 'INCOME', 'REFUND', 'BILL_PAYMENT'] },
    category: { type: 'string' },
    installment: {
      type: ['object', 'null'],
      properties: { current: { type: 'integer' }, total: { type: 'integer' } },
      required: ['current', 'total'],
    },
  },
  required: ['description', 'amount', 'day', 'month', 'year', 'time', 'kind', 'category', 'installment'],
};

export const receiptResponseSchema = {
  type: 'object',
  properties: { items: { type: 'array', items: itemSchema } },
  required: ['items'],
};

/** Envia a imagem ao Gemini e devolve o texto JSON da resposta. */
export async function generateReceiptJson(image: ReceiptImage, prompt: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new AiUnavailableError('config', 'GEMINI_API_KEY ausente');
  const model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model,
      contents: [
        {
          role: 'user',
          parts: [
            { inlineData: { mimeType: image.mimeType, data: Buffer.from(image.bytes).toString('base64') } },
            { text: prompt },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseJsonSchema: receiptResponseSchema,
        temperature: 0,
        abortSignal: AbortSignal.timeout(TIMEOUT_MS),
      },
    });
    const text = response.text;
    if (!text) throw new AiUnavailableError('unreadable');
    return text;
  } catch (err) {
    throw mapGeminiError(err);
  }
}

