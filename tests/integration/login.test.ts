import { beforeEach, describe, expect, it } from 'vitest';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { authOptions } from '@/lib/auth/config';
import { resetDb } from '../db';

type Authorize = (credentials: Record<string, string>, req: unknown) => Promise<unknown>;

// O provider de credenciais guarda o authorize em `options`.
const provider = authOptions.providers[0] as unknown as { options: { authorize: Authorize } };
const authorize = (email: string, password: string) =>
  provider.options.authorize({ email, password }, {});

const MENSAGEM = 'Email ou senha inválidos';

describe('login (authorize)', () => {
  beforeEach(async () => {
    await resetDb();
    await prisma.user.create({
      data: { email: 'ana@test.local', name: 'Ana', password: await bcrypt.hash('senha-correta', 4) },
    });
  });

  it('email inexistente e senha errada dão a mesma mensagem genérica', async () => {
    await expect(authorize('ninguem@test.local', 'senha-correta')).rejects.toThrow(MENSAGEM);
    await expect(authorize('ana@test.local', 'senha-errada')).rejects.toThrow(MENSAGEM);
  });

  it('credenciais corretas devolvem o usuário', async () => {
    await expect(authorize('ana@test.local', 'senha-correta')).resolves.toMatchObject({
      email: 'ana@test.local',
    });
  });
});
