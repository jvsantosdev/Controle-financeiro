import { describe, expect, it } from 'vitest';
import { ApiError } from '@google/genai';
import { AiUnavailableError, mapGeminiError } from '@/lib/ai/errors';

describe('mapGeminiError', () => {
  it('429 vira quota', () => {
    const e = mapGeminiError({ status: 429 });
    expect(e).toBeInstanceOf(AiUnavailableError);
    expect(e.kind).toBe('quota');
  });
  it('aborto/timeout vira timeout', () => {
    expect(mapGeminiError(new DOMException('x', 'AbortError')).kind).toBe('timeout');
    expect(mapGeminiError(new DOMException('x', 'TimeoutError')).kind).toBe('timeout');
    expect(mapGeminiError({ status: 408 }).kind).toBe('timeout');
  });
  it('chave ausente ou rejeitada vira config', () => {
    expect(mapGeminiError(new AiUnavailableError('config')).kind).toBe('config');
    expect(mapGeminiError({ status: 401 }).kind).toBe('config');
    expect(mapGeminiError({ status: 403 }).kind).toBe('config');
    expect(mapGeminiError({ status: 404 }).kind).toBe('config');
  });
  it('qualquer outro vira unreadable', () => {
    expect(mapGeminiError(new Error('boom')).kind).toBe('unreadable');
    expect(mapGeminiError('x').kind).toBe('unreadable');
  });
  it('não reembrulha AiUnavailableError', () => {
    const original = new AiUnavailableError('quota');
    expect(mapGeminiError(original)).toBe(original);
  });

  it('indisponibilidade do provedor (500, 502, 503) vira quota', () => {
    for (const status of [500, 502, 503]) {
      expect(mapGeminiError({ status }).kind).toBe('quota');
      // formato real do SDK: ApiError com status
      expect(mapGeminiError(new ApiError({ message: 'high demand', status })).kind).toBe('quota');
    }
  });
  it('erro de rede vira quota', () => {
    expect(mapGeminiError(new TypeError('fetch failed')).kind).toBe('quota');
    expect(mapGeminiError(Object.assign(new Error('x'), { code: 'ECONNRESET' })).kind).toBe('quota');
    expect(mapGeminiError(new Error('x', { cause: { code: 'ENOTFOUND' } })).kind).toBe('quota');
  });
  it('TypeError genérico não é tratado como falha de rede', () => {
    expect(mapGeminiError(new TypeError('x is not a function')).kind).toBe('unreadable');
  });
  it('400 (imagem/requisição ruim) continua unreadable', () => {
    expect(mapGeminiError(new ApiError({ message: 'bad image', status: 400 })).kind).toBe('unreadable');
  });
  it('ApiError real 429, 401 e 504', () => {
    expect(mapGeminiError(new ApiError({ message: 'x', status: 429 })).kind).toBe('quota');
    expect(mapGeminiError(new ApiError({ message: 'x', status: 401 })).kind).toBe('config');
    expect(mapGeminiError(new ApiError({ message: 'x', status: 504 })).kind).toBe('timeout');
  });
});
