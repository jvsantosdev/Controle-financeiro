# Leitura de print Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O usuário envia um print (comprovante ou fatura), a IA lê os gastos e sugere categoria, o usuário confere numa tabela e só então as transações são gravadas, sem duplicar o que já existe.

**Architecture:** Duas rotas: `POST /api/import/print` lê o print (limite diário, IA, marca repetidos) e **não grava**; `POST /api/import/print/confirm` valida os itens conferidos, repete a checagem de repetidos e grava tudo numa transação do banco. A IA fica isolada em `lib/ai/` (Gemini, camada gratuita); a lógica de negócio (comparar local, repetidos, converter a saída da IA em itens) são funções puras em `lib/finance/`.

**Tech Stack:** Next.js 16.4 (App Router, `--webpack`), Prisma 6 + Postgres, Zod 4, Vitest (integração em Postgres de verdade), SDK oficial do Google Gen AI para JS (`@google/genai`).

**Spec:** `docs/superpowers/specs/2026-12-02-leitura-de-print-design.md`

## Global Constraints

- Valores em **centavos** (`Int`). Datas só-dia gravadas ao **meio-dia UTC** (`dateInputToISO` de `lib/finance/dates.ts`). Dia "de hoje" em America/Sao_Paulo (`todayInputSP`).
- Rotas usam `route()` de `lib/api/route.ts` (401 sem sessão, `badRequest` 400, `HttpError`); `paymentMethodId` passa por `assertOwnPaymentMethod` (`lib/api/ownership.ts`). Mensagens ao usuário em português.
- O `AGENTS.md` avisa que este Next tem mudanças incompatíveis: consultar `node_modules/next/dist/docs/` antes de usar API do Next (ex.: `maxDuration`, `request.formData()`).
- Imagem aceita: PNG, JPEG ou WEBP, **até 4 MB**. A imagem é lida e descartada: nada vai para o banco nem para storage.
- Limite: **20 leituras/dia por usuário** (dia de Brasília) e teto geral diário em `PRINT_DAILY_GLOBAL_LIMIT` (padrão 200); estouro = **429**. Conta toda leitura que chegou à IA, mesmo sem confirmação, e nunca conta uploads rejeitados por tipo/tamanho.
- A chave da IA (`GEMINI_API_KEY`) só existe no servidor. **Nenhum teste automático chama a IA de verdade.**
- Repetido = mesma data + mesmo valor + mesmo local + mesmo horário (se os dois lados têm horário; senão só data+valor+local). Repetido nasce desmarcado; o usuário pode remarcar e aí grava (`force`).
- Pagamento de fatura nunca entra; estorno entra como INCOME; parcela entra com "(3/10)" na descrição; status padrão PAID.
- `prisma migrate deploy` roda no build **só** com `VERCEL_ENV=production`. Migração usa URL direta (`DIRECT_URL`).
- Convenções de teste: `resetDb`/`createUser` (`tests/db.ts`), `actAs` (`tests/auth.ts`), ctx `{ params: Promise.resolve({}) }`, banco `finflow_test` (`.env.test`).
- **Nada de push, merge ou deploy sem o OK do João.** Criar o branch `feat/leitura-de-print` a partir do `main` (o design doc já está no `main`, commit `5fa7f73`). Terminar cada task com `npx tsc --noEmit` e `npm test` verdes.

## Review Focus

1. Print sem nenhum gasto legível (IA devolve lista vazia): 422 "Não encontrei nenhum gasto", e a leitura conta no limite (Task 7).
2. Item malformado da IA (valor 0 ou negativo, data inexistente como 31/02, campo faltando): vira aviso, os outros itens continuam (Task 4).
3. Fatura sem ano e dia posterior a hoje ("28/12" lido em 02/01): assume o ano anterior (Task 4).
4. O mesmo print enviado de novo depois de confirmado: todos os itens voltam marcados como repetidos (Task 7).
5. Confirmação com método de pagamento de outro usuário, lista vazia ou lista acima de 200 itens: 400, nada gravado (Task 8).

---

### Task 1: Schema (horário da compra + leituras) e `DIRECT_URL`

**Files:**
- Modify: `prisma/schema.prisma`, `.env.example`, `.env.test`, `.github/workflows/ci.yml`
- Create: `prisma/migrations/<timestamp>_print_reading/migration.sql` (gerada), `tests/integration/print-schema.test.ts`

**Interfaces:**
- Produces: `Transaction.purchaseTime: string | null` (formato `HH:MM`); modelo `PrintReading { id, userId, createdAt }` (`prisma.printReading`), com `User.printReadings`; índice em `(userId, createdAt)` e em `createdAt`; `datasource` com `directUrl = env("DIRECT_URL")`.

- [ ] **Step 1: Write the failing test** `tests/integration/print-schema.test.ts`: `it('guarda o horário da compra e as leituras de print')` cria um usuário, uma `Transaction` com `purchaseTime: '19:42'` e uma `PrintReading`, e confere `findFirst` de cada; `it('transação sem horário continua válida')` cria sem `purchaseTime` e espera `null`.
- [ ] **Step 2: Run** `npx vitest run tests/integration/print-schema.test.ts` → FAIL (campo/modelo inexistente).
- [ ] **Step 3: Edit `schema.prisma`** (campo `purchaseTime String?` na `Transaction`, modelo `PrintReading`, `directUrl`). Subir o banco (`npm run db:up`), pôr `DIRECT_URL` igual ao `DATABASE_URL` no `.env` local, gerar com `npx prisma migrate dev --name print_reading --create-only`, conferir que o SQL só **adiciona** (nenhum DROP/ALTER destrutivo), aplicar no dev (`npx prisma migrate dev`) e no teste (`npm run db:test:migrate`).
- [ ] **Step 4:** Adicionar `DIRECT_URL` ao `.env.example` (comentário: no Neon, a URL sem `-pooler`), ao `.env.test` (igual ao `DATABASE_URL` de teste) e ao bloco `env:` do job no `ci.yml` (igual ao `DATABASE_URL` do CI).
- [ ] **Step 5: Run** `npx vitest run tests/integration/print-schema.test.ts` e depois `npx tsc --noEmit && npm test` → PASS.
- [ ] **Step 6: Commit** `feat: schema para horário da compra e leituras de print`

### Task 2: Comparação de local (`lib/finance/places.ts`)

**Files:**
- Create: `lib/finance/places.ts`, `tests/unit/finance/places.test.ts`

**Interfaces:**
- Produces: `normalizePlace(raw: string): string` e `samePlace(a: string, b: string): boolean`.

- [ ] **Step 1: Write the failing tests** (`describe('samePlace')`), com estas asserções:
  - `samePlace('IFD*IFOOD RESTAURANTE', 'iFood')` é `true`; `samePlace('Padaria Pão Quente', 'PADARIA PAO QUENTE LTDA')` é `true`.
  - `samePlace('Pix Maria', 'Pix João')` é `false`; `samePlace('Rei', 'Reino')` é `false` (o trecho menor tem de ter ≥ 4 caracteres).
  - Parcelas: `samePlace('Loja X (3/10)', 'Loja X (2/10)')` é `false`; `samePlace('Loja X (3/10)', 'Loja X (3/10)')` é `true`; só um dos lados com parcela compara sem ela.
  - `normalizePlace('MP *Padaria  do Zé!')` é `'padaria do ze'`; string vazia nunca é igual a nada (`samePlace('', '')` é `false`).
- [ ] **Step 2: Run** `npx vitest run tests/unit/finance/places.test.ts` → FAIL.
- [ ] **Step 3: Implement** em `lib/finance/places.ts`: `normalizePlace` usa `categoryKey`, remove prefixos de adquirente (`ifd`, `pag`, `mp`, `pg`, `ec`, `sq`, `zp` seguidos de `*`) e troca qualquer caractere fora de `a-z0-9()/` e espaço por espaço, colapsando espaços. `samePlace`: extrai `(n/m)` de cada lado; se os dois têm e diferem, `false`; compara sem a parcela: igual, ou o menor com ≥ 4 caracteres contido no maior.
- [ ] **Step 4: Run** o teste → PASS.
- [ ] **Step 5: Commit** `feat: comparação tolerante de local da compra`

### Task 3: Repetidos (`lib/finance/duplicates.ts`)

**Files:**
- Create: `lib/finance/duplicates.ts`, `tests/unit/finance/duplicates.test.ts`

**Interfaces:**
- Consumes: `samePlace` (Task 2).
- Produces:
  - `interface PurchaseKey { description: string; amount: number; date: string /* YYYY-MM-DD */; time: string | null }`
  - `interface ExistingTransaction { description: string; amount: number; date: Date; purchaseTime: string | null }`
  - `isSamePurchase(a: PurchaseKey, b: PurchaseKey): boolean`
  - `markDuplicates(items: PurchaseKey[], existing: ExistingTransaction[]): boolean[]` (mesma ordem de `items`; um item é repetido se bate com algum existente **ou com um item anterior da própria lista**).

- [ ] **Step 1: Write the failing tests:**
  - `isSamePurchase` é `true` para mesma data/valor/local sem horário nos dois lados, e com horário igual; `false` com horários diferentes (`19:42` x `20:10`); `true` quando só um lado tem horário; `false` se valor, data ou local diferem.
  - `markDuplicates` com um existente (`date: new Date('2026-11-20T12:00:00Z')`, `purchaseTime: null`) marca `[true, false]` para `[mesmo gasto, outro valor]`.
  - Dentro da lista: dois itens iguais com o mesmo horário → `[false, true]`; iguais com horários diferentes → `[false, false]`.
- [ ] **Step 2: Run** `npx vitest run tests/unit/finance/duplicates.test.ts` → FAIL.
- [ ] **Step 3: Implement.** O dia do existente vem de `date.toISOString().slice(0, 10)` (datas só-dia ficam ao meio-dia UTC).
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: detecção de gastos repetidos`

### Task 4: Itens do print (`lib/finance/print.ts`) e categorias do usuário

**Files:**
- Create: `lib/finance/print.ts`, `tests/unit/finance/print.test.ts`
- Modify: `lib/finance/categories.ts` (+ teste em `tests/unit/finance/categories.test.ts`)

**Interfaces:**
- Produces em `categories.ts`: `collectCategories(names: string[]): string[]` (sem duplicata por `categoryKey`, mantém a primeira grafia, ordem alfabética pt-BR, ignora vazias).
- Produces em `print.ts`:
  - `type PrintKind = 'EXPENSE' | 'INCOME' | 'REFUND' | 'BILL_PAYMENT'`
  - `aiItemSchema` (Zod): `description: string (trim, ≥1)`, `amount: number > 0` (em **reais**, decimal), `day: int 1-31`, `month: int 1-12`, `year: int | null`, `time: 'HH:MM' | null`, `kind: PrintKind`, `category: string`, `installment: { current: int ≥1, total: int ≥2 } | null`.
  - `interface PrintItem { description: string; amount: number /* centavos */; date: string /* YYYY-MM-DD */; time: string | null; type: 'INCOME' | 'EXPENSE'; category: string; isNewCategory: boolean; ignored: 'BILL_PAYMENT' | null }`
  - `resolveReceiptDate(day: number, month: number, year: number | null, today: string): string | null` (`null` se a data não existe).
  - `buildPrintItems(rawItems: unknown[], ctx: { today: string; categories: string[] }): { items: PrintItem[]; warnings: string[] }`.

- [ ] **Step 1: Write the failing tests** (today = `'2026-12-02'`):
  - `resolveReceiptDate(15, 11, null, today)` → `'2026-11-15'`; `(28, 12, null, '2027-01-02')` → `'2026-12-28'` (data no futuro volta um ano); `(31, 2, 2026, today)` → `null`; ano informado é respeitado.
  - `buildPrintItems`: `amount: 1234.56` vira `123456`; `kind: 'REFUND'` → `type: 'INCOME'`; `'BILL_PAYMENT'` → `ignored: 'BILL_PAYMENT'`; `installment {3,10}` com descrição `'Loja X'` → `'Loja X (3/10)'`, e não duplica se a descrição já traz `(3/10)`.
  - Categoria: `'mercado'` com `categories: ['Mercado']` → `'Mercado'`, `isNewCategory: false`; `'pet shop'` sem correspondência → `'Pet shop'`, `isNewCategory: true`; vazia → `'Outros'`.
  - Malformados: `[{amount: 0,…}, {amount: 10, day: 31, month: 2,…}, itemOk]` devolve 1 item e 2 avisos (texto do tipo `Item 1 ignorado: …`).
  - `collectCategories(['Mercado', 'mercado', ' Lazer ', ''])` → `['Lazer', 'Mercado']`.
- [ ] **Step 2: Run** `npx vitest run tests/unit/finance/print.test.ts tests/unit/finance/categories.test.ts` → FAIL.
- [ ] **Step 3: Implement.** Valor: `Math.round(amount * 100)`. Cada item é validado sozinho com `aiItemSchema.safeParse`.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: conversão da saída da IA em itens de lançamento`

### Task 5: Camada da IA (`lib/ai/`)

**Files:**
- Create: `lib/ai/errors.ts`, `lib/ai/prompt.ts`, `lib/ai/gemini.ts`, `lib/ai/index.ts`, `tests/unit/ai/errors.test.ts`, `tests/unit/ai/prompt.test.ts`, `tests/unit/ai/index.test.ts`
- Modify: `package.json` (dependência), `.env.example`

**Interfaces:**
- Produces:
  - `class AiUnavailableError extends Error { kind: 'quota' | 'timeout' | 'unreadable' | 'config' }` e `mapGeminiError(err: unknown): AiUnavailableError` em `errors.ts`.
  - `buildReceiptPrompt(ctx: { categories: string[]; today: string }): string` em `prompt.ts`.
  - `generateReceiptJson(image: ReceiptImage, prompt: string): Promise<string>` em `gemini.ts` (devolve o texto JSON da resposta).
  - `type ReceiptImage = { bytes: Uint8Array; mimeType: 'image/png' | 'image/jpeg' | 'image/webp' }` e `readReceiptImage(image: ReceiptImage, ctx: { categories: string[]; today: string }): Promise<unknown[]>` em `index.ts` (os itens crus, validados depois por `buildPrintItems`). Reexporta `AiUnavailableError`.

- [ ] **Step 1: Write the failing tests:**
  - `errors.test.ts`: `mapGeminiError({ status: 429 })` → `kind 'quota'`; erro de aborto/timeout → `'timeout'`; chave ausente (`new Error('GEMINI_API_KEY')`-like definido no passo 3) → `'config'`; qualquer outro → `'unreadable'`.
  - `prompt.test.ts`: o texto contém a data de hoje, cada categoria do usuário, e as regras do spec (pagamento de fatura é `BILL_PAYMENT`, estorno é `REFUND`, parcela vai em `installment`, valor em reais, ano `null` se não aparece, horário só quando visível).
  - `index.test.ts` (com `vi.mock('@/lib/ai/gemini')`): JSON `{"items":[{…}]}` devolve o array; texto que não é JSON, ou sem `items` array, lança `AiUnavailableError` com `kind 'unreadable'`; erro vindo do gemini é propagado já mapeado.
- [ ] **Step 2: Run** `npx vitest run tests/unit/ai` → FAIL.
- [ ] **Step 3: Implement.** Instalar o SDK oficial do Google para JS e **confirmar na documentação atual do Gemini** o nome do pacote, o envio de imagem inline e o JSON estruturado (`responseMimeType` + schema); não chutar a API. Ler `GEMINI_API_KEY` (e `GEMINI_MODEL`, com padrão definido no Step 5) do ambiente; sem chave, lançar `AiUnavailableError('config')`. Timeout de 45 s. Documentar `GEMINI_API_KEY`, `GEMINI_MODEL`, `PRINT_DAILY_GLOBAL_LIMIT` no `.env.example`.
- [ ] **Step 4: Run** `npx vitest run tests/unit/ai` e `npx tsc --noEmit` → PASS.
- [ ] **Step 5: Escolher o modelo (precisa do João).** Pedir ao João que crie a chave no Google AI Studio e a coloque no `.env` local (nunca no chat nem no git). Com ela, rodar um script descartável (fora do repo, no scratchpad) com 2 ou 3 prints reais (um comprovante, uma fatura), testando os modelos Flash gratuitos que a documentação lista com entrada de imagem. Fixar como padrão de `GEMINI_MODEL` o que leu valor, data e local corretamente, e registrar no `.env.example` qual foi e por quê. Se o João ainda não tiver a chave, deixar esta etapa pendente e seguir (as outras tasks não dependem dela).
- [ ] **Step 6: Commit** `feat: leitura de print com Gemini isolada em lib/ai`

### Task 6: Limite diário (`lib/api/print-quota.ts`)

**Files:**
- Create: `lib/api/print-quota.ts`, `tests/integration/print-quota.test.ts`
- Modify: `lib/finance/dates.ts` (+ teste em `tests/unit/finance/dates.test.ts`)

**Interfaces:**
- Produces: `dayRangeSP(ref: Date): { start: Date; end: Date }` (dia de Brasília; `end` exclusivo); `PRINT_USER_DAILY_LIMIT = 20`; `printGlobalDailyLimit(env?: NodeJS.ProcessEnv): number` (lê `PRINT_DAILY_GLOBAL_LIMIT`, padrão 200); `consumePrintReading(userId: string, now?: Date): Promise<{ remainingToday: number }>` (lança `HttpError(429, …)`).

- [ ] **Step 1: Write the failing tests:**
  - `dayRangeSP(new Date('2026-12-02T02:00:00Z'))` → `start` `2026-12-01T03:00:00Z` (ainda é dia 1 em Brasília), `end` `2026-12-02T03:00:00Z`.
  - Integração: 20 chamadas passam, a 21ª lança 429 com "20 prints hoje"; `remainingToday` da 1ª é 19; leitura de ontem (`createdAt` no dia anterior em Brasília) não conta; outro usuário não é afetado; com `PRINT_DAILY_GLOBAL_LIMIT=2` e duas leituras de usuários diferentes, a terceira (de qualquer um) lança 429 com a mensagem "A leitura de prints atingiu o limite de hoje. Tente amanhã."; leitura de outro dia não conta para o teto geral.
- [ ] **Step 2: Run** `npx vitest run tests/unit/finance/dates.test.ts tests/integration/print-quota.test.ts` → FAIL.
- [ ] **Step 3: Implement.** `dayRangeSP` segue a mesma técnica de `startOfMonthSP` (offset do próprio instante). Checar usuário e teto geral por contagem em `printReading` e só então criar a linha.
- [ ] **Step 4: Run** os testes e `npm test` → PASS.
- [ ] **Step 5: Commit** `feat: limite diário de leituras de print`

### Task 7: `POST /api/import/print`

**Files:**
- Create: `app/api/import/print/route.ts`, `tests/integration/import-print.test.ts`

**Interfaces:**
- Consumes: `consumePrintReading` (6), `readReceiptImage`/`AiUnavailableError` (5), `buildPrintItems`/`PrintItem` (4), `collectCategories` (4), `markDuplicates` (3), `todayInputSP`.
- Produces: resposta `200 { items: (PrintItem & { duplicate: boolean })[]; warnings: string[]; categories: string[]; remainingToday: number }`. Erros: 400 (sem arquivo, tipo fora de PNG/JPEG/WEBP, acima de 4 MB; **sem consumir o limite**), 422 (nenhum gasto encontrado), 429 (limite), 503 (IA sem cota ou sem chave), 504 (timeout), 422 (IA devolveu algo ilegível). `export const maxDuration = 60`.

- [ ] **Step 1: Write the failing tests** em `import-print.test.ts` com `vi.mock('@/lib/ai')` (função falsa que devolve itens fixos; `AiUnavailableError` real via `vi.importActual`):
  - sem sessão → 401; arquivo `.gif` e arquivo > 4 MB → 400 e `printReading` continua com 0 linhas.
  - leitura válida devolve os itens com categoria do usuário (semear transações com categoria `Mercado` e orçamento com `Lazer` e conferir `categories`), `remainingToday: 19`, e grava **zero** transações.
  - gasto que já existe (mesma data/valor/local) volta com `duplicate: true`; pagamento de fatura volta com `ignored: 'BILL_PAYMENT'`.
  - **Review Focus 4:** ler, confirmar gravando as transações direto pelo Prisma, ler de novo o mesmo print → todos `duplicate: true`.
  - **Review Focus 1:** IA devolve `[]` → 422 "Não encontrei nenhum gasto" e `printReading` tem 1 linha.
  - IA lança `quota` → 503; `timeout` → 504; `unreadable` → 422; 21ª leitura → 429.
  - Isolamento: transação idêntica de **outro** usuário não marca repetido.
- [ ] **Step 2: Run** `npx vitest run tests/integration/import-print.test.ts` → FAIL.
- [ ] **Step 3: Implement** com `route()`. Ordem: validar arquivo → `consumePrintReading` → categorias do usuário (transações + orçamentos, via `collectCategories`) → `readReceiptImage` (falhas mapeadas para `HttpError`) → `buildPrintItems` → buscar transações do usuário só no intervalo de datas dos itens → `markDuplicates`. Mensagens em português.
- [ ] **Step 4: Run** o teste, `npx tsc --noEmit` e `npm test` → PASS.
- [ ] **Step 5: Commit** `feat: rota de leitura de print`

### Task 8: `POST /api/import/print/confirm`

**Files:**
- Create: `app/api/import/print/confirm/route.ts`, `tests/integration/import-print-confirm.test.ts`
- Modify: `lib/validation.ts`

**Interfaces:**
- Consumes: `markDuplicates` (3), `assertOwnPaymentMethod`, `dateInputToISO`, `normalizeCategory`.
- Produces: `printConfirmSchema` em `lib/validation.ts`: `{ items: { description: string (trim, ≥1); amount: int > 0; date: 'YYYY-MM-DD' (data real); time?: 'HH:MM' | null; type: 'INCOME' | 'EXPENSE'; category: string (trim, ≥1, normalizeCategory); status: 'PAID' | 'PENDING'; paymentMethodId?: string | null; force?: boolean }[] }` com `.min(1).max(200)`. Rota: `200 { importedCount: number; skippedDuplicates: number; message: string }`.

- [ ] **Step 1: Write the failing tests:**
  - sem sessão → 401; grava itens com `date` ao meio-dia UTC, `purchaseTime`, categoria normalizada, `userId` do usuário e status informado.
  - repetido sem `force` é descartado (`skippedDuplicates: 1`); com `force: true` grava; item igual a outro **da mesma lista** é descartado se não tiver `force`.
  - transação criada entre a leitura e a confirmação (inserida pelo Prisma antes do POST) também barra.
  - **Review Focus 5:** `paymentMethodId` de outro usuário → 400 e nada gravado; `items: []` → 400; 201 itens → 400; data `2026-02-31` → 400.
  - Tudo ou nada: se um item falhar na validação, nenhuma transação é criada.
- [ ] **Step 2: Run** `npx vitest run tests/integration/import-print-confirm.test.ts` → FAIL.
- [ ] **Step 3: Implement.** Validar com `printConfirmSchema.parse`; `assertOwnPaymentMethod` para cada id distinto; buscar existentes do usuário nas datas envolvidas; `markDuplicates`; filtrar os repetidos sem `force`; `prisma.$transaction([createMany])` como a rota de CSV.
- [ ] **Step 4: Run** o teste, `npx tsc --noEmit` e `npm test` → PASS.
- [ ] **Step 5: Commit** `feat: confirmação da leitura de print`

### Task 9: Tela (aba "Ler print" em `/import`)

**Files:**
- Create: `lib/client/resize-image.ts`, `components/import/PrintImport.tsx`
- Modify: `app/import/page.tsx`

**Interfaces:**
- Consumes: `POST /api/import/print`, `POST /api/import/print/confirm` (Tasks 7 e 8), `GET /api/payment-methods`.
- Produces: `resizeImageForUpload(file: File, maxBytes?: number): Promise<File>` (padrão 4 MB; arquivo menor passa direto; maior é redesenhado num canvas com lado maior ≤ 2000 px e exportado em JPEG, baixando a qualidade 0.9 → 0.8 → 0.7 até caber; se não couber, lança erro em português).

- [ ] **Step 1: Implement.** No topo de `app/import/page.tsx`, um seletor de duas abas ("Arquivo CSV" mantém o conteúdo atual, "Ler print (IA)" renderiza `<PrintImport />`). `PrintImport`: escolher/arrastar imagem com miniatura; aviso fixo "Enquanto usamos a camada gratuita do Google Gemini, o Google pode usar o conteúdo do print para melhorar os produtos dele. Não envie prints com dados que você não quer compartilhar."; botão "Ler print" (mostra `remainingToday` depois da leitura); tabela de conferência com caixa de seleção, data, descrição, categoria (campo com `datalist` de `categories`, selo "nova" quando `isNewCategory`), tipo, valor e status por linha; linha `duplicate` aparece riscada, desmarcada e com "já lançado" (marcar vira `force: true`); linha `ignored` aparece cinza, sem caixa, com "ignorado: pagamento de fatura"; seletor de status para todas as linhas e de método de pagamento para todas; botão "Confirmar (N)" com N = linhas marcadas; avisos (`warnings`) acima da tabela; sucesso mostra `importedCount` e `skippedDuplicates`. Reaproveitar as classes e o estilo da página atual.
- [ ] **Step 2: Verificar no navegador** (`preview_start` com o config `finflow`, conta demo local): com um `fetch` falso injetado na página devolvendo itens variados (normal, repetido, pagamento de fatura, categoria nova), conferir a tabela, o contador, o comportamento do `force` e a chamada de confirmação; testar a imagem grande (> 4 MB) sendo reduzida; testar mobile (`resize_window`). Se o João já tiver posto a chave, fazer também uma leitura real com um print de verdade. Sem erros no console.
- [ ] **Step 3:** `npx tsc --noEmit` e `npm test` → PASS.
- [ ] **Step 4: Commit** `feat: tela para ler prints e conferir antes de gravar`

### Task 10: Build com migração só em produção, README e fechamento

**Files:**
- Create: `scripts/build-steps.mjs`, `scripts/build-steps.d.mts`, `scripts/vercel-build.mjs`, `tests/unit/build-steps.test.ts`
- Modify: `package.json` (`"build"`), `README.md`

**Interfaces:**
- Produces: `buildSteps(env: Record<string, string | undefined>): string[][]` — lista de comandos (`['prisma','generate']`, `['prisma','migrate','deploy']`, `['next','build','--webpack']`); o `migrate deploy` só entra com `env.VERCEL_ENV === 'production'`.

- [ ] **Step 1: Write the failing test** `build-steps.test.ts`: `buildSteps({})` e `buildSteps({ VERCEL_ENV: 'preview' })` não têm `migrate`; `buildSteps({ VERCEL_ENV: 'production' })` tem `migrate deploy` **entre** `generate` e `next build`.
- [ ] **Step 2: Run** `npx vitest run tests/unit/build-steps.test.ts` → FAIL.
- [ ] **Step 3: Implement.** `vercel-build.mjs` executa cada passo com `spawnSync(process.execPath, [binDoPacote, ...args], { stdio: 'inherit' })` (como o script `db:test:migrate`, portável no Windows) e para no primeiro erro; `"build": "node scripts/vercel-build.mjs"`. Conferir se `prisma generate` funciona com `DIRECT_URL` **ausente** (como num deploy de Preview); se falhar, resolver no passo (não deixar o Preview quebrar). Rodar `npm run build` localmente (sem `VERCEL_ENV`).
- [ ] **Step 4: README:** seção "Leitura de print" (o que faz, que é Gemini na camada gratuita e o aviso de privacidade, variáveis `GEMINI_API_KEY`, `GEMINI_MODEL`, `PRINT_DAILY_GLOBAL_LIMIT`, `DIRECT_URL`, limites) e, na parte de produção, o passo a passo do João: (1) rodar os 2 comandos do baseline da fase 1 **antes** do primeiro deploy deste branch; (2) cadastrar na Vercel `GEMINI_API_KEY`, `DIRECT_URL` (URL do Neon **sem** pooler) e, se quiser, `PRINT_DAILY_GLOBAL_LIMIT`.
- [ ] **Step 5: Verificação final:** `npx tsc --noEmit`, `npm test` e `npm run build` verdes; `git status` limpo; CI do GitHub verde depois do push (que só acontece com o OK do João).
- [ ] **Step 6: Commit** `feat: migração só em produção no build e documentação da leitura de print`
