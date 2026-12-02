// quota = provedor indisponível ou acima do limite (429, 500, 502, 503, falha de rede); o usuário deve tentar depois.
// timeout = demorou demais; config = chave/modelo inválido; unreadable = resposta vazia/inválida ou imagem rejeitada (400).
export type AiUnavailableKind = 'quota' | 'timeout' | 'unreadable' | 'config';

export class AiUnavailableError extends Error {
  kind: AiUnavailableKind;
  constructor(kind: AiUnavailableKind, message?: string) {
    super(message ?? `IA indisponível: ${kind}`);
    this.name = 'AiUnavailableError';
    this.kind = kind;
  }
}

const NETWORK_CODES = new Set(['ECONNRESET', 'ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'EAI_AGAIN', 'UND_ERR_SOCKET']);

function isNetworkError(err: unknown): boolean {
  const e = err as { name?: unknown; message?: unknown; code?: unknown; cause?: unknown } | null;
  if (!e || typeof e !== 'object') return false;
  if (typeof e.code === 'string' && NETWORK_CODES.has(e.code)) return true;
  if (typeof e.message === 'string' && e.message.includes('fetch failed')) return true;
  const cause = e.cause as { code?: unknown } | undefined;
  return typeof cause?.code === 'string' && NETWORK_CODES.has(cause.code);
}

/** Traduz qualquer erro do SDK/rede para um AiUnavailableError. */
export function mapGeminiError(err: unknown): AiUnavailableError {
  if (err instanceof AiUnavailableError) return err;
  const e = err as { name?: unknown; status?: unknown } | null;
  const name = typeof e?.name === 'string' ? e.name : '';
  const status = typeof e?.status === 'number' ? e.status : undefined;
  if (name === 'AbortError' || name === 'TimeoutError' || status === 408 || status === 504) {
    return new AiUnavailableError('timeout');
  }
  if (status === 429 || status === 500 || status === 502 || status === 503) return new AiUnavailableError('quota');
  if (status === 401 || status === 403 || status === 404) return new AiUnavailableError('config');
  if (isNetworkError(err)) return new AiUnavailableError('quota');
  return new AiUnavailableError('unreadable');
}

/** Registra o erro ORIGINAL (sem chave de API nem corpo da requisição) antes de mapeá-lo. */
export function logAiError(err: unknown, kind: AiUnavailableKind): void {
  const e = err as { name?: unknown; status?: unknown; message?: unknown } | null;
  console.error('[ai] falha na leitura do print', {
    kind,
    status: typeof e?.status === 'number' ? e.status : undefined,
    name: typeof e?.name === 'string' ? e.name : undefined,
    message: typeof e?.message === 'string' ? e.message : String(err),
  });
}
