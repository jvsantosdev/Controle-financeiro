# Finflow: polimento fase 1. Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fazer o Finflow mostrar e gravar dados reais, com segurança por usuário, código organizado, testes contra um Postgres de verdade e CI.

**Architecture:**
- A lógica de negócio sai das rotas e vai para funções puras em `lib/finance/*`, testadas com unidade.
- As rotas passam a ser finas: autenticam, validam com Zod, chamam o Prisma e a `lib/finance`, e respondem por um helper único (`lib/api/route.ts`).
- Os testes de integração chamam os handlers exportados (`GET`/`POST`…) com um `NextRequest`, contra o banco `test` do Docker. Só `getServerSession` é mockado; o Prisma nunca é.

**Tech Stack:** Next.js 16.4 (webpack), React 19, Prisma 6 + PostgreSQL 16 (Docker), NextAuth 4, Zod 4, Vitest, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-11-30-polimento-fase-1-design.md`

## Global Constraints

- Valores sempre em **centavos** (`Int`). Datas de "mês corrente" calculadas em **America/Sao_Paulo**.
- **Não mudar o `schema.prisma`** nesta fase. A migração `0_init` só documenta o estado atual.
- Rotas: sem sessão → `401 {error}`; Zod inválido → `400 {error, issues}`; recurso de outro usuário ou inexistente → `404`; `paymentMethodId` de outro usuário → `400`.
- Proibido mockar o Prisma em teste de rota.
- Cada task termina com `npx tsc --noEmit`, `npm test` e `npm run build` verdes.
- Antes de usar uma API do Next (route handlers, `NextRequest`, `params`), consultar `node_modules/next/dist/docs/`, como pede o `AGENTS.md`.
- Mensagens para o usuário em PT-BR.

## Review Focus

- **Fuso no mês corrente:** uma transação às 23:30 do dia 31, horário de Brasília (02:30 UTC do dia 1), conta no mês 31, não no seguinte. Teste em Task 4.
- **Categorias com acento e caixa:** "Alimentação", "alimentacao" e " ALIMENTAÇÃO " somam juntas no gráfico e no orçamento. Teste em Task 4 e Task 5.
- **CSV com BOM e `;` como separador** (export do Excel em PT-BR): deve ser lido. Teste em Task 6.
- **Isolamento entre usuários:** os dados do usuário B nunca aparecem nem são alterados pelo A, inclusive no dashboard e no CSV. Testes em Tasks 2, 4 e 6.
- **Banco vazio:** usuário novo, sem transações, vê zeros e listas vazias, sem erro 500. Teste em Task 4.

---

### Task 1: Ambiente de teste (Docker, Vitest, migração inicial, CI)

**Files:**
- Create: `docker-compose.yml` (serviço `db`: postgres:16, porta 5433, bancos `finflow_dev` e `finflow_test` via script de init)
- Create: `docker/init.sql`
- Create: `.env.test` (DATABASE_URL do `finflow_test`, NEXTAUTH_SECRET fixo de teste). Commitado, porque não tem segredo real.
- Modify: `.env.example` (DATABASE_URL apontando para o `finflow_dev` do Docker)
- Create: `prisma/migrations/0_init/migration.sql` (via `prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script`) e `prisma/migrations/migration_lock.toml`
- Create: `vitest.config.ts` (alias `@` → raiz; `setupFiles: tests/setup.ts`; `fileParallelism: false` para os testes de integração)
- Create: `tests/setup.ts` (carrega `.env.test`), `tests/db.ts` (`resetDb(): Promise<void>` com TRUNCATE CASCADE de todas as tabelas; `createUser(email?): Promise<User>`)
- Create: `tests/auth.ts`: `actAs(userId: string | null): void`, mock de `getServerSession`
- Create: `tests/request.ts`: `jsonRequest(method, url, body?): NextRequest`
- Create: `.github/workflows/ci.yml` (service postgres:16; `npm ci`, `prisma migrate deploy` no banco de teste, `tsc --noEmit`, `npm test`)
- Modify: `package.json` scripts: `"test": "vitest run"`, `"test:watch": "vitest"`, `"db:up": "docker compose up -d db"`, `"db:test:migrate": "dotenv -e .env.test -- prisma migrate deploy"` (ou equivalente sem dependência nova)

**Interfaces:**
- Produces: `resetDb`, `createUser`, `actAs`, `jsonRequest`, usados por todos os testes de integração.

- [ ] **Step 1:** Teste de fumaça `tests/integration/db.test.ts`: `createUser()` cria um usuário e `resetDb()` zera a contagem de usuários.
- [ ] **Step 2:** Rodar `npm test`. Esperado: FAIL, porque o banco ainda não existe.
- [ ] **Step 3:** Criar compose, init, migração e helpers. `npm run db:up` e aplicar as migrações no banco de teste.
- [ ] **Step 4:** Rodar `npm test`. Esperado: PASS.
- [ ] **Step 5:** README: seção "Rodando localmente com Docker" e seção "Produção (feito pelo João)", com os comandos `migrate diff --from-url $NEON --to-schema-datamodel` e `migrate resolve --applied 0_init`.
- [ ] **Step 6:** Commit `chore: ambiente de teste com Docker, Vitest, migração inicial e CI`.

### Task 2: Helper de rota único (401/400/404/500) e isolamento por usuário

**Files:**
- Create: `lib/api/route.ts`:
  - `class HttpError extends Error { status: number }`
  - `notFound(): HttpError`, `badRequest(msg: string): HttpError`
  - `route<C>(handler: (req: NextRequest, ctx: C & { userId: string }) => Promise<Response>): (req, ctx) => Promise<Response>` (resolve a sessão e mapeia `HttpError`/`ZodError`/desconhecido)
  - `publicRoute(handler)`, para o register
- Modify: `lib/auth/session.ts` (`getCurrentUserId` lança `HttpError(401)`)
- Move: `lib/auth.ts` → `lib/auth/users.ts` (atualizar o import em `app/api/auth/register/route.ts`)
- Modify: todas as rotas em `app/api/**/route.ts`, exceto `auth/[...nextauth]`, para usar `route()`. Trocar `findUnique({id})` + checagem 403 por `findFirst({ where: { id, userId } })` → `notFound()`. Remover `any`.
- Test: `tests/integration/auth-isolation.test.ts`

- [ ] **Step 1:** Testes:
  - para cada rota protegida (lista em array), `actAs(null)` → 401;
  - A cria budget, goal, payment-method e transaction; `actAs(B)` faz GET/PUT/DELETE em cada `[id]` → 404, e o registro de A continua igual.
- [ ] **Step 2:** `npm test`. Esperado: FAIL (500 em vez de 401, 403 em vez de 404).
- [ ] **Step 3:** Implementar `lib/api/route.ts` e migrar as rotas.
- [ ] **Step 4:** `npm test`. Esperado: PASS. Depois `npx tsc --noEmit` e `npm run build`.
- [ ] **Step 5:** Commit `refactor: helper de rota único com 401/404 e isolamento por usuário`.

### Task 3: Método de pagamento precisa ser do usuário

**Files:**
- Create: `lib/api/ownership.ts`: `assertOwnPaymentMethod(userId: string, paymentMethodId?: string | null): Promise<void>` (lança `badRequest('Método de pagamento inválido')`)
- Modify: `app/api/transactions/route.ts` (POST), `app/api/transactions/[id]/route.ts` (PUT)
- Test: `tests/integration/transactions.test.ts`

- [ ] **Step 1:** Testes:
  - A cria uma transação com o método de B → 400 e nada é gravado;
  - com o próprio método → 201;
  - PUT trocando para o método de B → 400.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS + tsc + build.
- [ ] **Step 5:** Commit `fix: impede usar método de pagamento de outro usuário`.

### Task 4: Dashboard com dados reais

**Files:**
- Create: `lib/finance/dates.ts`:
  - `monthRangeSP(ref: Date): { start: Date; end: Date }` (limites do mês em America/Sao_Paulo, em UTC)
  - `lastMonthsSP(ref: Date, n: number): { key: string; label: string; start: Date; end: Date }[]` (label "Jan"…"Dez")
- Create: `lib/finance/categories.ts`:
  - `normalizeCategory(raw: string): string` (trim, espaços colapsados, primeira letra maiúscula, resto preservado)
  - `categoryKey(raw: string): string` (sem acento, minúsculo, trim)
- Create: `lib/finance/dashboard.ts`, funções puras sobre `TxLite = { amount: number; type: 'INCOME'|'EXPENSE'; status: 'PAID'|'PENDING'; date: Date; category: string; paymentMethodType?: string | null }`:
  - `summarize(txs: TxLite[], now: Date, paymentMethodsCount: number): DashboardSummary`, com os campos `totalBalance, monthlyIncome, monthlyExpenses, pendingTransactions, paymentMethodsCount, upcomingBills`
  - `incomeExpenseSeries(txs, now, months = 6): { month: string; income: number; expenses: number }[]`
  - `categoryDistribution(txs, now): { category: string; amount: number }[]` (despesas **pagas** do mês, agrupadas por `categoryKey`, rótulo = primeira grafia vista, ordem decrescente)
- Modify:
  - `app/api/dashboard/summary/route.ts`, que passa a devolver `{ summary, incomeExpense, categories }`
  - `app/api/transactions/latest/route.ts` (5 mais recentes do usuário, `orderBy: [{date:'desc'},{createdAt:'desc'}]`)
- Modify: `app/dashboard/page.tsx`, `components/dashboard/IncomeExpenseChart.tsx` e `CategoryDistributionChart.tsx` (recebem `data` por prop; remover o `sampleData`; estado vazio "Sem dados neste período")
- Test: `tests/unit/finance/*.test.ts`, `tests/integration/dashboard.test.ts`

Regras do `summarize` (do spec):
- saldo = Σ INCOME pagas − Σ EXPENSE pagas, com `date <= now`;
- entradas e saídas do mês = pagas dentro de `monthRangeSP(now)`;
- `upcomingBills` = Σ EXPENSE PENDING em método `CREDIT_CARD`;
- pendentes = contagem PENDING.

- [ ] **Step 1:** Testes unitários:
  - `summarize` com um conjunto fixo, com valores esperados calculados à mão, incluindo uma transação paga no futuro, que fica fora do saldo;
  - o caso de fuso do Review Focus;
  - `categoryKey('Alimentação') === categoryKey(' alimentacao ')`;
  - usuário sem transações → zeros e arrays vazios.
- [ ] **Step 2:** Testes de integração:
  - A e B com transações; `actAs(A)` GET summary → só os números de A;
  - latest → só de A, máximo 5, na ordem certa.
- [ ] **Step 3:** FAIL → implementar → PASS + tsc + build.
- [ ] **Step 4:** Abrir o app local (`npm run dev` com o banco dev), criar uma conta, cadastrar 3 transações e conferir que os cards e os gráficos refletem os valores. Print para o João.
- [ ] **Step 5:** Commit `fix: dashboard com dados reais do usuário`.

### Task 5: Categorias consistentes (escrita e orçamento)

**Files:**
- Modify: `lib/validation.ts` (`category` com `.transform(normalizeCategory)` nos schemas de transação e de orçamento)
- Modify: `app/api/budgets/summary/route.ts` (gasto por `categoryKey`, não por igualdade exata; a lógica de casamento vai para `lib/finance/budgets.ts`: `budgetProgress(budgets, txs): BudgetWithSpending[]`)
- Test: `tests/unit/finance/budgets.test.ts`, `tests/integration/budgets.test.ts`

- [ ] **Step 1:** Testes:
  - orçamento "Mercado" + despesas "mercado" e "MERCADO " → `spent` soma as duas;
  - POST de transação com `"  mercado "` → grava `"Mercado"`.
- [ ] **Step 2:** FAIL → implementar → PASS + tsc + build.
- [ ] **Step 3:** Commit `fix: categorias normalizadas na escrita e no orçamento`.

### Task 6: Importação de CSV de verdade

**Files:**
- Create: `lib/finance/csv.ts`, puro:
  - `parseTransactionsCsv(text: string, methods: { id: string; name: string; createdAt: Date }[]): { rows: ImportRow[]; errors: { row: number; message: string }[]; warnings: { row: number; message: string }[] }`
  - detecta `,` ou `;`, remove o BOM e aceita os cabeçalhos PT/EN que já existem;
  - valor negativo ou "débito" → `EXPENSE` com valor positivo;
  - data ilegível → erro da linha;
  - aceita datas `dd/mm/aaaa` e ISO;
  - método casado por `categoryKey(name)` → o mais antigo + warning se houver duplicado; sem match → `null` + warning.
- Modify: `app/api/import/csv/route.ts` (preview devolve `rows` (até 10), `errors` e `warnings`; import com erros → 400; sem erros → `prisma.transaction.createMany` dentro de `prisma.$transaction`, devolve `{ importedCount }`)
- Modify: `app/import/page.tsx` (mostrar os warnings no preview)
- Test: `tests/unit/finance/csv.test.ts`, `tests/integration/import.test.ts`, `tests/fixtures/*.csv` (um padrão com vírgula; um do "Excel PT-BR" com `;`, BOM e valores negativos; um com uma data inválida)

- [ ] **Step 1:** Testes unitários das regras acima, um por regra.
- [ ] **Step 2:** Testes de integração:
  - import do fixture válido → a contagem de transações de A aumenta em N e B fica intocado;
  - fixture com uma linha inválida → 400 e **zero** gravadas;
  - `preview=true` não grava.
- [ ] **Step 3:** FAIL → implementar → PASS + tsc + build.
- [ ] **Step 4:** Commit `fix: importação de CSV grava as transações (tudo ou nada)`.

### Task 7: Acabamento

**Files:**
- Modify: `lib/auth/config.ts`: login com mensagem genérica "Email ou senha inválidos", para não revelar se o email existe
- Modify: `README.md`: o que o app faz, link do app no ar, como rodar e testar, badge do CI, prints (os mesmos do portfólio)

- [ ] **Step 1:** Teste: `authorize` com email inexistente e com senha errada → a mesma mensagem.
- [ ] **Step 2:** FAIL → implementar → PASS + tsc + build.
- [ ] **Step 3:** Commit `chore: mensagem de login genérica e README`.
