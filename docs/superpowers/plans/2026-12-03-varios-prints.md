# Vários prints Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Escolher vários prints, remover antes de ler, ler em sequência e importar tudo numa tabela só.

**Architecture:** Regras puras (fila de arquivos, leitura em sequência, repetidos entre prints) em `lib/client/print-batch.ts`; `components/import/PrintImport.tsx` só desenha e chama. Servidor e banco não mudam.

**Tech Stack:** Next 16, React 19, Vitest 5.

**Spec:** `docs/superpowers/specs/2026-12-03-varios-prints-design.md`

## Global Constraints
- Branch `feat/varios-prints`, a partir de `origin/main`.
- Máximo 20 imagens na lista; PNG, JPEG ou WEBP; importação de até 200 lançamentos.
- Visual Musgo: só tokens, ícones do `components/ui/Icon`, sem emoji. Textos em português.
- Nenhuma mudança em `app/api/`, `prisma/` ou `lib/ai/`.

## Review Focus
- Imagem que não é extrato no meio do lote: as outras são lidas, ela fica com a mensagem do servidor (teste na Task 1).
- Limite do dia estoura no meio: nenhuma requisição a mais, lidos preservados (Task 1).
- Tentar de novo não duplica linhas nem apaga edições (Task 1: `appendRows`).
- Remover um print lido recalcula os riscos: o gasto repetido que sobrou volta a valer (Task 1: `removeSource`).
- Mais de 200 lançamentos marcados: botão bloqueado com explicação (Task 2, navegador).

---

### Task 1: Regras do lote

**Files:**
- Create: `lib/client/print-batch.ts`
- Test: `tests/unit/client/print-batch.test.ts`

**Interfaces:**
- Consumes: `isSamePurchase(a, b)` de `lib/finance/duplicates.ts`.
- Produces:
  - `MAX_PRINTS = 20`
  - `addFiles<F extends FileLike>(current: F[], incoming: F[]): { files: F[]; notices: string[] }` com `FileLike = { name: string; size: number; lastModified: number; type: string }`
  - `class ReadError extends Error { status: number }`
  - `readInSequence<T, R>(items: T[], readOne: (item: T) => Promise<R>, hooks: { onStart(item: T, index: number): void; onDone(item: T, result: R): void; onFail(item: T, message: string): void }): Promise<{ stopped: string | null }>`
  - `type BatchRow = PurchaseKey & { sourceId: number; serverDuplicate: boolean; ignored: string | null; duplicate: boolean; checked: boolean }`
  - `appendRows<T extends BatchRow>(rows: T[], incoming: T[]): T[]`
  - `removeSource<T extends BatchRow>(rows: T[], sourceId: number): T[]`

- [ ] **Step 1: Testes que falham**, um `it` por regra:
  - `addFiles`: dois arquivos iguais viram um e `notices` contém o nome; `text/plain` fica fora com aviso; com 19 na lista e 3 novos, entra 1 e há aviso citando 20.
  - `readInSequence`: com 3 itens e o 2º lançando `new ReadError('Não encontrei nenhum gasto', 422)`, `onDone` roda para 1 e 3, `onFail` para o 2, `stopped === null`; as chamadas não se sobrepõem (contador de simultâneas ≤ 1).
  - `readInSequence`: 2º lançando `ReadError('Você já leu 20 prints hoje. Tente amanhã.', 429)` → `readOne` chamado 2 vezes, `stopped` igual à mensagem.
  - `appendRows`: gasto igual vindo de outro `sourceId` entra com `duplicate: true, checked: false`; linha antiga editada (`checked: true`, descrição alterada) fica intacta; dois itens iguais do mesmo `sourceId` com `serverDuplicate: false` não são marcados aqui.
  - `removeSource`: removendo a fonte do original, a cópia da outra fonte volta a `duplicate: false, checked: true`; se `serverDuplicate: true`, continua riscada.
- [ ] **Step 2:** `npx vitest run tests/unit/client/print-batch.test.ts` → FAIL (módulo não existe).
- [ ] **Step 3:** Implementar. `duplicate = serverDuplicate || existe linha anterior de outro sourceId com isSamePurchase`; `checked` só é recalculado em linhas novas ou cujo `duplicate` mudou; `ignored` nunca fica `checked`.
- [ ] **Step 4:** Mesmo comando → PASS.
- [ ] **Step 5:** Commit `feat(import): regras para ler vários prints`.

### Task 2: Tela

**Files:**
- Modify: `components/import/PrintImport.tsx`

**Interfaces:**
- Consumes: tudo que a Task 1 produz; `resizeImageForUpload`; `POST /api/import/print` (campo `file`).

- [ ] **Step 1:** Trocar `file` por uma fila `{ id, file, url, status: 'pending' | 'reading' | 'done' | 'failed', message? }`; input com `multiple`; soltar vários; revogar `URL.createObjectURL` ao remover e ao desmontar; limpar `input.value` após escolher.
- [ ] **Step 2:** Grade de miniaturas com nome, estado e botão X (`aria-label="Remover <nome>"`, desabilitado durante a leitura). X chama `removeSource`; avisos guardam o `sourceId` e o nome do print.
- [ ] **Step 3:** Botão "Ler N print(s)" (conta `pending` + `failed`), progresso "Lendo i de n", `appendRows` a cada resultado, categorias unidas sem repetir, `stopped` exibido como erro. `id` de linha vem de um contador, único no lote.
- [ ] **Step 4:** Importar: acima de 200 marcados, botão desabilitado com "Importe no máximo 200 lançamentos por vez: desmarque alguns." Após sucesso, limpar fila e tabela.
- [ ] **Step 5:** `npx tsc --noEmit`; `npm test`; `npx next build --webpack` → verdes.
- [ ] **Step 6:** No navegador (Docker ligado, `finflow`), aba Ler print: adicionar 3 imagens (extrato, comprovante, a mesma repetida), conferir que a repetida não entra, remover uma com X, ler, conferir tabela única e importação; 375px sem estouro; tema claro e escuro.
- [ ] **Step 7:** Commit `feat(import): vários prints de uma vez, com miniaturas e remoção`.
