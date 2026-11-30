import { NextRequest } from 'next/server';

/** Monta um NextRequest com corpo JSON opcional, para chamar handlers de rota direto. */
export function jsonRequest(method: string, url: string, body?: unknown): NextRequest {
  const absolute = url.startsWith('http') ? url : `http://localhost:3000${url}`;
  return new NextRequest(absolute, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
