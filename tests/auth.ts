/**
 * Simula a sessão do NextAuth nos testes.
 *
 * Uso:
 *   import { actAs } from '../auth';
 *   actAs(user.id);   // próximas chamadas a getServerSession devolvem esse usuário
 *   actAs(null);      // sem sessão (rotas devem responder 401)
 *
 * Como funciona: o mock `vi.mock('next-auth', ...)` é registrado aqui e, como
 * este arquivo é importado em tests/setup.ts, vale para todos os testes.
 * Sem actAs, a sessão é null. O estado é zerado antes de cada teste.
 */
import { beforeEach, vi } from 'vitest';

let currentUserId: string | null = null;

vi.mock('next-auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('next-auth')>();
  const getServerSession = async () =>
    currentUserId
      ? { user: { id: currentUserId }, expires: new Date(Date.now() + 3_600_000).toISOString() }
      : null;
  return { ...actual, default: actual.default, getServerSession };
});

beforeEach(() => {
  currentUserId = null;
});

export function actAs(userId: string | null): void {
  currentUserId = userId;
}
