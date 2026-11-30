import { loadEnvFile } from 'node:process';
import path from 'node:path';

// Carrega .env.test antes de qualquer import de lib/db (Prisma lê DATABASE_URL ao instanciar).
// loadEnvFile não sobrescreve variáveis já definidas (ex.: DATABASE_URL do CI).
loadEnvFile(path.resolve(import.meta.dirname, '../.env.test'));

// Registra o mock de sessão (vi.mock é içado dentro de tests/auth.ts) para todos os testes.
import './auth';
