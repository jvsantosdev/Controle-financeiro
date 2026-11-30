import { prisma } from '@/lib/db';
import type { User } from '@prisma/client';

let counter = 0;

/** Zera todas as tabelas do banco de teste (exceto o controle de migrações do Prisma). */
export async function resetDb(): Promise<void> {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
  `;
  if (tables.length === 0) return;
  const list = tables.map((t) => `"public"."${t.tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}

/** Cria um usuário de teste. Sem e-mail, gera um único por chamada. */
export async function createUser(email?: string): Promise<User> {
  counter += 1;
  return prisma.user.create({
    data: {
      email: email ?? `user${counter}-${Date.now()}@test.local`,
      password: 'hash-de-teste', // nunca usado para login real
      name: `Usuário ${counter}`,
    },
  });
}
