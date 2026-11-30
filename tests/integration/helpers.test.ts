import { describe, expect, it } from 'vitest';
import { getCurrentUserId } from '@/lib/auth/session';
import { actAs } from '../auth';
import { jsonRequest } from '../request';

describe('helpers de teste', () => {
  it('actAs controla a sessão vista por lib/auth/session', async () => {
    await expect(getCurrentUserId()).rejects.toThrow('Not authenticated');
    actAs('abc');
    await expect(getCurrentUserId()).resolves.toBe('abc');
    actAs(null);
    await expect(getCurrentUserId()).rejects.toThrow('Not authenticated');
  });

  it('jsonRequest monta NextRequest com corpo JSON', async () => {
    const req = jsonRequest('POST', '/api/x', { a: 1 });
    expect(req.method).toBe('POST');
    expect(new URL(req.url).pathname).toBe('/api/x');
    expect(await req.json()).toEqual({ a: 1 });
  });
});
