export type AiUnavailableKind = 'quota' | 'timeout' | 'unreadable' | 'config';

export class AiUnavailableError extends Error {
  kind: AiUnavailableKind;
  constructor(kind: AiUnavailableKind, message?: string) {
    super(message ?? `IA indisponível: ${kind}`);
    this.name = 'AiUnavailableError';
    this.kind = kind;
  }
}

/** Traduz qualquer erro do SDK/rede para um AiUnavailableError. */
export function mapGeminiError(err: unknown): AiUnavailableError {
  if (err instanceof AiUnavailableError) return err;
  const e = err as { name?: unknown; status?: unknown } | null;
  const name = typeof e?.name === 'string' ? e.name : '';
  const status = typeof e?.status === 'number' ? e.status : undefined;
  if (status === 429) return new AiUnavailableError('quota');
  if (name === 'AbortError' || name === 'TimeoutError' || status === 408 || status === 504) {
    return new AiUnavailableError('timeout');
  }
  if (status === 401 || status === 403 || status === 404) return new AiUnavailableError('config');
  return new AiUnavailableError('unreadable');
}
