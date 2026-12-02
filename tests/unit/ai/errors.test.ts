import { describe, expect, it } from 'vitest';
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
    expect(mapGeminiError({ status: 500 }).kind).toBe('unreadable');
    expect(mapGeminiError('x').kind).toBe('unreadable');
  });
  it('não reembrulha AiUnavailableError', () => {
    const original = new AiUnavailableError('quota');
    expect(mapGeminiError(original)).toBe(original);
  });
});
