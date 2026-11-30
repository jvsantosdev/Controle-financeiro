/** Recusa qualquer banco cujo nome não termine em `_test` (resetDb dá TRUNCATE em tudo). */
export function assertTestDatabase(url: string | undefined): void {
  let dbName = '';
  try {
    dbName = new URL(url ?? '').pathname.replace(/^\//, '');
  } catch {
    throw new Error('DATABASE_URL de teste ausente ou inválida; os testes exigem um banco terminado em _test.');
  }
  if (!dbName.endsWith('_test')) {
    throw new Error(
      `Recusando rodar testes: o banco "${dbName}" não termina em _test (resetDb apaga todas as tabelas).`,
    );
  }
}
