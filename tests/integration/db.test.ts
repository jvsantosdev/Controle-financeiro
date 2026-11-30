import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import { createUser, resetDb } from '../db';

describe('ambiente de teste', () => {
  beforeEach(resetDb);

  it('createUser cria um usuário e resetDb zera a contagem', async () => {
    const user = await createUser();
    expect(user.id).toBeTruthy();
    expect(await prisma.user.count()).toBe(1);

    await resetDb();
    expect(await prisma.user.count()).toBe(0);
  });
});
