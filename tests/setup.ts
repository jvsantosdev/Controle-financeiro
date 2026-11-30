import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';
import { assertTestDatabase } from './guard';

// Os testes SEMPRE usam o .env.test, sobrescrevendo qualquer DATABASE_URL já presente
// no ambiente (dev, produção), e abortam se o banco não terminar em _test.
// Precisa rodar antes de qualquer import de lib/db (Prisma lê DATABASE_URL ao instanciar).
const env = parseEnv(readFileSync(path.resolve(import.meta.dirname, '../.env.test'), 'utf8'));
Object.assign(process.env, env);
assertTestDatabase(process.env.DATABASE_URL);

// Registra o mock de sessão (vi.mock é içado dentro de tests/auth.ts) para todos os testes.
import './auth';
