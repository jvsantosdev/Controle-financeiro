import { NextRequest, NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { getCurrentUserId } from '@/lib/auth/session';

/** Erro com status HTTP; o helper de rota o transforma em `{ error }` com esse status. */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export function notFound(): HttpError {
  return new HttpError(404, 'Registro não encontrado');
}

export function badRequest(msg: string): HttpError {
  return new HttpError(400, msg);
}

/** Contexto que o Next passa como 2º argumento de todo route handler. */
type NextRouteContext = { params: Promise<Record<string, string | string[]>> };

function errorResponse(error: unknown): Response {
  if (error instanceof HttpError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: error.issues[0]?.message || 'Dados inválidos', issues: error.issues },
      { status: 400 },
    );
  }
  console.error('Erro inesperado na rota:', error);
  return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 });
}

/**
 * Rota autenticada: resolve a sessão (401 sem ela), passa `ctx.userId` ao handler
 * e converte erros (HttpError → status próprio, ZodError → 400, resto → 500).
 * `C` é o contexto do Next (rotas dinâmicas: `{ params: Promise<{ id: string }> }`).
 */
export function route<C extends NextRouteContext = NextRouteContext>(
  handler: (req: NextRequest, ctx: C & { userId: string }) => Promise<Response>,
): (req: NextRequest, ctx: C) => Promise<Response> {
  return async (req, ctx) => {
    try {
      const userId = await getCurrentUserId();
      return await handler(req, { ...ctx, userId });
    } catch (error) {
      return errorResponse(error);
    }
  };
}

/** Rota sem sessão (ex.: cadastro), com o mesmo tratamento de erros de `route()`. */
export function publicRoute(
  handler: (req: NextRequest) => Promise<Response>,
): (req: NextRequest) => Promise<Response> {
  return async (req) => {
    try {
      return await handler(req);
    } catch (error) {
      return errorResponse(error);
    }
  };
}
