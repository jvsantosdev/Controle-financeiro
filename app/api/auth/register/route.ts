import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { badRequest, publicRoute } from '@/lib/api/route';
import { createUser, getUserByEmail } from '@/lib/auth/users';

const registerSchema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres').optional(),
  email: z.string().email('Email inválido'),
  password: z.string().min(6, 'Senha deve ter pelo menos 6 caracteres'),
});

export const POST = publicRoute(async (request) => {
  const { email, password, name } = registerSchema.parse(await request.json());

  if (await getUserByEmail(email)) {
    throw badRequest('Email já está em uso');
  }

  try {
    await createUser({ email, password, name });
  } catch (error) {
    // Cadastro simultâneo com o mesmo email: a constraint única do banco decide.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw badRequest('Email já está em uso');
    }
    throw error;
  }

  return NextResponse.json({ message: 'Conta criada com sucesso' }, { status: 201 });
});
