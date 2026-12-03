# Redesign "Musgo" e tema claro/escuro: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dar ao Finflow a identidade visual "Musgo" (claro e escuro) em todas as telas e fazer o botão de tema trocar o app inteiro.

**Architecture:** Tokens de cor semânticos em variáveis CSS (`:root` = claro, `.dark` = escuro) expostos como utilitários do Tailwind 4 (`bg-card`, `text-ink`...). As telas deixam de usar pares `slate/blue/emerald + dark:` e passam a usar só os tokens, então o tema vira só troca de variável. Lógica nova (série do saldo, variação, ícone por categoria, contraste) é função pura com teste; o resto é migração visual conferida por busca no código e no navegador.

**Tech Stack:** Next 16.4 (`--webpack`), React 19, Tailwind 4, next-themes (`attribute="class"`), Recharts, `next/font/google`, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-02-redesign-musgo-design.md`

## Global Constraints

- Nenhuma mudança de rotas de API, banco, regras de negócio ou textos de negócio; só apresentação.
- Zero azul/roxo/índigo/violeta/sky/ciano/teal e zero `bg-gradient` na interface. Única exceção: o fundo do cartão de crédito visual (degradê verde-musgo sutil).
- Sem vermelho puro (`rose-`, `red-`): saídas e alertas em `gold`; ação destrutiva = botão `bg-gold text-page`, com rótulo claro.
- Sem emoji como ícone: ícones são SVG de traço (`components/ui/Icon.tsx`).
- Sem dependência nova (só `next/font`, que já vem com o Next). Antes de usar `next/font`, conferir `node_modules/next/dist/docs` (AGENTS.md do repo).
- Tema padrão: `defaultTheme="system"`, escolha lembrada pelo `next-themes`.
- Paleta (escuro / claro): bg `#1D2820` / `#F1ECDF`; side `#16201A` / `#E7E0CE`; card `#243228` / `#FAF6EA`; ink `#ECE5D3` / `#1D2820`; mute `#9AA595` / `#566052`; line `#33443A` / `#D9D1BB`; gold `#D9A441` / `#855608`; pos `#8FBF8A` / `#2D6535`; chip `#2C3D31` / `#E6DFCA`.
- Contraste >= 4,5 para ink, mute, gold e pos sobre bg, card e side nos dois temas.
- Fontes: Newsreader (títulos e saldo grande, itálico no saldo), DM Sans (interface), JetBrains Mono (valores e extratos, `letter-spacing` levemente negativo).
- Cards: fundo `card`, raio 14px (`rounded-[14px]`), sem sombra azulada; bordas `border-line` só onde separam conteúdo. Foco de campos e botões: anel `gold`.
- `npx tsc --noEmit`, `npm test` (214 testes existentes + os novos) e `next build` verdes ao final de cada task que altera código.

## Review Focus

- Primeira visita com o Windows em modo escuro e `localStorage` vazio: o app abre escuro e o botão muda para claro (e vice-versa); recarregar mantém.
- Saldo negativo: a variação e o sinal não mostram "▲" verde para queda; formatação em R$ com sinal correto.
- Mês anterior sem movimento (série com mês de 0): a variação não divide por zero nem mostra `NaN`/`Infinity`; mostra "sem base" ou omite o selo.
- Categoria desconhecida ou em branco: recebe o ícone padrão, sem erro.
- Rosca de gastos sem nenhum gasto no mês: mostra estado vazio legível, sem gráfico quebrado.
- Texto longo (descrição de transação, nome de categoria) não estoura o card nem a fita do rodapé.

---

### Task 1: Tokens de cor, tema e fontes

**Files:**
- Modify: `app/globals.css`, `app/layout.tsx`, `app/providers.tsx`, `components/ThemeToggle.tsx`
- Test: `tests/unit/design-tokens.test.ts`

**Interfaces:**
- Produces: utilitários Tailwind `bg-page`, `bg-side`, `bg-card`, `bg-chip`, `text-ink`, `text-mute`, `text-gold`, `text-pos`, `border-line`, `bg-gold`, `bg-pos`, `ring-gold`; famílias `font-serif` (Newsreader), `font-sans` (DM Sans), `font-mono` (JetBrains Mono); `ThemeToggle` (default export, sem props) como interruptor; `@custom-variant dark` ativo. Todas as tasks seguintes consomem isso.

- [ ] **Step 1: Escrever o teste de tokens** em `tests/unit/design-tokens.test.ts`: lê `app/globals.css` como texto; extrai os blocos `:root{...}` e `.dark{...}` e converte as variáveis `--page --side --card --ink --mute --line --gold --pos --chip` em mapa hex. Casos: (a) `:root` e `.dark` definem as 9 variáveis; (b) `globals.css` contém `@custom-variant dark (&:where(.dark, .dark *));`; (c) para cada tema, razão de contraste WCAG (luminância relativa, fórmula padrão) de `ink`, `mute`, `gold` e `pos` sobre `page`, `card` e `side` é >= 4.5; (d) os valores hex batem exatamente com a paleta das Global Constraints.
- [ ] **Step 2: Rodar `npx vitest run tests/unit/design-tokens.test.ts`.** Esperado: FAIL (variáveis ausentes).
- [ ] **Step 3: Reescrever `app/globals.css`:** manter `@import "tailwindcss"`; adicionar `@custom-variant dark (&:where(.dark, .dark *));`; definir as 9 variáveis em `:root` (claro) e `.dark` (escuro); `@theme inline` mapeando `--color-page: var(--page)`, `--color-side`, `--color-card`, `--color-ink`, `--color-mute`, `--color-line`, `--color-gold`, `--color-pos`, `--color-chip`, e `--font-sans/--font-serif/--font-mono` para as variáveis do `next/font`; `body { background: var(--page); color: var(--ink); font-family: var(--font-sans) }` com transição curta de cor. Remover `--background/--foreground` e o `font-family: system-ui`.
- [ ] **Step 4: `app/layout.tsx`:** carregar Newsreader (pesos 400/500, estilos normal e italic), DM Sans (400/500/600) e JetBrains Mono (400/500) com `next/font/google`, `variable` = `--font-newsreader`, `--font-dm-sans`, `--font-jetbrains-mono` (e apontar os `--font-*` do `@theme` para elas); aplicar as classes `variable` no `<html>`; manter `suppressHydrationWarning`; trocar o `title` para "Finflow".
- [ ] **Step 5: `components/ThemeToggle.tsx`:** interruptor de 34x18px (trilho `bg-line`, bolinha `bg-ink` que desliza), `aria-label="Alternar tema claro/escuro"`, `role="switch"` com `aria-checked`; usa `resolvedTheme` do `next-themes` (não `theme`/`systemTheme`) para decidir o próximo valor; antes de montar renderiza um placeholder do mesmo tamanho (sem `animate-pulse` cinza). `app/providers.tsx` fica como está (`attribute="class" defaultTheme="system" enableSystem`).
- [ ] **Step 6: Rodar o teste de tokens.** Esperado: PASS (4 casos).
- [ ] **Step 7: Verificar no navegador** (`preview_start` do dev server): abrir `/login`, alternar o botão e confirmar que `document.documentElement.classList` alterna `dark` e que `getComputedStyle(document.body).backgroundColor` muda entre `rgb(29, 40, 32)` e `rgb(241, 236, 223)`; recarregar e confirmar que a escolha persiste. Esperado: as duas condições verdadeiras.
- [ ] **Step 8: Commit** `feat(ui): tokens de cor Musgo, fontes e tema que realmente troca`.

### Task 2: Funções puras do dashboard e ícone por categoria

**Files:**
- Create: `lib/finance/dashboard-view.ts`, `lib/ui/category-icon.ts`
- Test: `tests/unit/dashboard-view.test.ts`, `tests/unit/category-icon.test.ts`

**Interfaces:**
- Produces:
  - `type MonthPoint = { month: string; income: number; expenses: number }` (mesmo formato de `incomeExpenseSeries`).
  - `netSeries(points: MonthPoint[]): number[]` → `income - expenses` por mês, na ordem recebida.
  - `monthDelta(points: MonthPoint[]): { pct: number; direction: 'up' | 'down' | 'flat' } | null` → variação percentual do saldo líquido do último mês contra o anterior; `null` quando há menos de 2 pontos ou o anterior é 0 (sem base).
  - `savingsRate(income: number, expenses: number): number | null` → `(income - expenses) / income * 100`, arredondado a 1 casa, `null` se `income <= 0`.
  - `type CategoryIconKey = 'cart' | 'bus' | 'pill' | 'home' | 'fun' | 'food' | 'other'`
  - `categoryIconKey(category: string): CategoryIconKey` → casa por palavra-chave sem acento/caixa usando `categoryKey` de `lib/finance/categories.ts` (mercado/supermercado→cart; transporte/uber/combustível→bus; saúde/farmácia→pill; moradia/aluguel/casa→home; lazer/streaming→fun; restaurante/alimentação→food); qualquer outra, vazia ou em branco → `other`.

- [ ] **Step 1: Escrever os testes.** `dashboard-view.test.ts`: `netSeries` com `[{income:100,expenses:40},{income:50,expenses:80}]` → `[60,-30]`; `monthDelta` com nets `[100, 150]` → `{pct:50,direction:'up'}`; `[100, 50]` → `{pct:-50,direction:'down'}`; `[100,100]` → direction `flat`; anterior 0 → `null`; um ponto só → `null`; saldo líquido negativo no anterior (`[-100, -50]`) usa o módulo do anterior (resultado `{pct:50,direction:'up'}`) e nunca devolve `NaN`/`Infinity`; `savingsRate(4200,1015.4)` → `75.8`; `savingsRate(0,10)` → `null`. `category-icon.test.ts`: "Mercado", "supermercado", "MERCADO " → `cart`; "Saúde" e "Farmácia" → `pill`; "" , "   ", "Xyz" → `other`.
- [ ] **Step 2: Rodar `npx vitest run tests/unit/dashboard-view.test.ts tests/unit/category-icon.test.ts`.** Esperado: FAIL (módulos inexistentes).
- [ ] **Step 3: Implementar** os dois módulos com as assinaturas acima (sem dependências; `categoryKey` é o normalizador já existente).
- [ ] **Step 4: Rodar os testes.** Esperado: PASS.
- [ ] **Step 5: Commit** `feat(ui): funções puras de série, variação mensal e ícone de categoria`.

### Task 3: Ícones e sparkline

**Files:**
- Create: `components/ui/Icon.tsx`, `components/ui/Sparkline.tsx`
- Test: `tests/unit/sparkline.test.ts`

**Interfaces:**
- Consumes: `CategoryIconKey` (Task 2).
- Produces:
  - `type IconName = CategoryIconKey | 'coin' | 'home-nav' | 'swap' | 'card' | 'pie' | 'target' | 'upload' | 'arrow-up' | 'arrow-down' | 'plus' | 'menu' | 'close' | 'logout' | 'clock'`
  - `Icon({ name, className }: { name: IconName; className?: string }): JSX.Element`, SVG 24x24 de traço (`stroke="currentColor"`, `strokeWidth 1.8`, `fill="none"`), `aria-hidden`.
  - `sparklinePath(values: number[], width: number, height: number): { line: string; area: string } | null` (exportada de `Sparkline.tsx`) → caminhos SVG `M..L..` normalizados ao min/max, `null` com menos de 2 valores; série constante desenha linha reta no meio (sem divisão por zero).
  - `Sparkline({ values, className }: { values: number[]; className?: string })` usa `stroke="var(--pos)"` e preenchimento em degradê da mesma cor (único degradê permitido fora do cartão: é parte do gráfico), sem renderizar nada quando `sparklinePath` é `null`.

- [ ] **Step 1: Teste de `sparklinePath`:** `[0,10]` em 100x40 → linha começa em `0,40` e termina em `100,0`; série constante `[5,5,5]` → todos os `y` iguais e finitos; `[1]` e `[]` → `null`; `area` fecha em `L{width},{height} L0,{height}Z`; nenhum `NaN` na string para valores negativos `[-3,-1,-2]`.
- [ ] **Step 2: Rodar `npx vitest run tests/unit/sparkline.test.ts`.** Esperado: FAIL.
- [ ] **Step 3: Implementar** `Sparkline.tsx` e `Icon.tsx` (os 22 ícones; os de categoria e navegação seguem o desenho do mockup aprovado `.superpowers/brainstorm/*/content/musgo-financas-v2.html`, que serve de referência de traço).
- [ ] **Step 4: Rodar o teste.** Esperado: PASS.
- [ ] **Step 5: Commit** `feat(ui): conjunto de ícones e sparkline do saldo`.

### Task 4: AppShell, autenticação e landing

**Files:**
- Modify: `components/layout/AppShell.tsx`, `components/auth/LogoutButton.tsx`, `app/(auth)/layout.tsx`, `app/(auth)/login/page.tsx`, `app/(auth)/register/page.tsx`, `app/page.tsx`

**Interfaces:**
- Consumes: tokens e `ThemeToggle` (Task 1), `Icon` (Task 3).
- Produces: `AppShell({ children })` mantém a mesma assinatura; as telas seguintes só trocam o conteúdo.

- [ ] **Step 1: AppShell:** menu lateral `bg-side` (sem borda azulada; `border-line` à direita), logo "finflow" em `font-serif italic` com `Icon coin`, sem "Gestão Inteligente"; item ativo invertido (`bg-ink text-page`), inativo `text-mute hover:text-ink`; ícones via `Icon` (trocar os SVGs inline de `navigation`); botão "Nova Transação" em `bg-ink text-page` com `Icon plus`; rodapé com avatar `bg-chip` e `LogoutButton`; `ThemeToggle` no topo (desktop e cabeçalho mobile); gaveta mobile e backdrop mantêm o comportamento atual, com `bg-page/40`. Rótulo do item de importação passa a "Importar" (cobre CSV e print).
- [ ] **Step 2: Auth:** `(auth)/layout.tsx`, login e cadastro em `bg-page`, cartão central `bg-card rounded-[14px]`, título em `font-serif`, campos `bg-page border-line focus:ring-gold`, botão primário `bg-ink text-page`, mensagens de erro em `text-gold` com `Icon clock`/`close` (sem vermelho); `LogoutButton` em `text-mute hover:text-ink`.
- [ ] **Step 3: Landing `app/page.tsx`:** repensar no estilo Musgo: título serifado grande, subtítulo `text-mute`, dois botões (entrar/cadastrar), espaço generoso, sem gradiente nem emoji; manter os mesmos destinos de link e a lógica de redirecionamento atual.
- [ ] **Step 4: Verificação estática:** `grep -nE "slate-|blue-|indigo-|purple-|violet-|sky-|cyan-|teal-|emerald-|rose-|red-|amber-|gray-|bg-gradient|dark:" components/layout components/auth "app/(auth)" app/page.tsx components/ThemeToggle.tsx`. Esperado: nenhuma linha.
- [ ] **Step 5: Verificação no navegador:** `/`, `/login`, `/register` e o shell (logado) nos dois temas, desktop e 375px; menu mobile abre/fecha; item ativo correto; `npx tsc --noEmit` limpo.
- [ ] **Step 6: Commit** `feat(ui): AppShell, login, cadastro e landing no estilo Musgo`.

### Task 5: Dashboard e gráficos

**Files:**
- Modify: `app/dashboard/page.tsx`, `components/dashboard/IncomeExpenseChart.tsx`, `components/dashboard/CategoryDistributionChart.tsx`, `components/dashboard/LatestTransactionsWidget.tsx`

**Interfaces:**
- Consumes: `netSeries`, `monthDelta`, `savingsRate` (Task 2); `Icon`, `Sparkline` (Task 3); `categoryIconKey` (Task 2); `IncomeExpenseData`, `CategoryAmount`, `DashboardSummary` existentes (sem alterar a API).

- [ ] **Step 1: Cabeçalho e herói:** saudação em `font-serif` sem emoji; card herói com "Saldo disponível" (`summary.totalBalance`) em `font-serif italic` grande (prefixo "R$" menor e `text-mute`), selo de variação (`monthDelta(incomeExpense)`: "▲ 12,4% vs. mês anterior" em `text-pos`, "▼" em `text-gold`, omitido quando `null`) e `Sparkline` de `netSeries(incomeExpense)` ao lado.
- [ ] **Step 2: Cards de resumo:** Entradas (seta `arrow-up`, `text-pos`), Saídas (`arrow-down`, `text-gold`), valores em `font-mono`; Faturas a pagar, Pendentes e Métodos ativos viram cards menores no mesmo estilo (ícones `card`, `clock`, `coin`), sem cores por categoria; dados e rótulos iguais aos de hoje.
- [ ] **Step 3: Ações rápidas e Insights:** ações rápidas com `Icon` e hover `border-gold`; card de dicas sem emoji e sem tons azul/verde-claro (fundo `bg-chip`).
- [ ] **Step 4: `IncomeExpenseChart`:** barras de entrada em `var(--pos)` e de saída em `var(--gold)`, grade `stroke="var(--line)"`, eixos e tooltip em `var(--mute)`/`bg-card border-line`; tooltip legível nos dois temas.
- [ ] **Step 5: `CategoryDistributionChart`:** rosca com paleta `['var(--gold)','var(--pos)','#B88A3C','#5E7A63','#8A6E3B','#9AA08A']` (tons terra/verde, sem azul/roxo), total no centro em `font-mono`, legenda com valores em R$; **estado vazio** legível quando `data` vazio ou soma 0 ("Sem gastos neste mês").
- [ ] **Step 6: `LatestTransactionsWidget`:** linhas com `Icon` por `categoryIconKey(t.category)` em círculo `bg-chip`, descrição com `truncate`, categoria e data em `text-mute` pequeno, valor em `font-mono` (`text-pos` entrada, `text-gold` saída), separador `border-dashed border-line`; fita de resumo no rodapé do dashboard com entradas, saídas e `savingsRate` (omitida se `null`).
- [ ] **Step 7: Verificação estática** (mesmo `grep` da Task 4, aplicado a `app/dashboard components/dashboard`). Esperado: nenhuma linha. Exceção: hex de tons terra da paleta do gráfico no `CategoryDistributionChart` é permitido.
- [ ] **Step 8: Verificação no navegador** com a conta demo (o repo tem seed/fixtures de teste; usar a conta local): dashboard nos dois temas, desktop e 375px; saldo, selo e sparkline presentes; com a conta sem gastos no mês, rosca mostra estado vazio; descrição longa não estoura o card. `npx tsc --noEmit` e `npm test` verdes.
- [ ] **Step 9: Commit** `feat(ui): dashboard Musgo com saldo em destaque, sparkline e rosca`.

### Task 6: Transações

**Files:**
- Modify: `app/transactions/page.tsx`, `app/transactions/new/page.tsx`, `app/transactions/[id]/page.tsx`, `components/transactions/TransactionForm.tsx`

**Interfaces:**
- Consumes: tokens, `Icon`, `categoryIconKey`.

- [ ] **Step 1: Lista** (`transactions/page.tsx`): filtros e busca em campos `bg-card border-line focus:ring-gold`; linhas no estilo extrato (ícone de categoria, valor em `font-mono`, status Pago/Pendente como selo `bg-chip`), `truncate` em textos longos; estado vazio e erro no estilo Musgo (erro em `text-gold`).
- [ ] **Step 2: Formulário e telas nova/detalhe:** `TransactionForm` com campos, seletores e toggles de tipo (Entrada/Saída) nos tokens; botão primário `bg-ink text-page`; "Excluir" no detalhe com `bg-gold text-page` (sem vermelho); manter validações e campos como estão.
- [ ] **Step 3: Verificação estática** (mesmo `grep`, em `app/transactions components/transactions`). Esperado: nenhuma linha.
- [ ] **Step 4: Verificação no navegador:** lista, nova e detalhe nos dois temas e em 375px; criar uma transação de teste na conta demo e confirmar que salva e aparece. `tsc` e `npm test` verdes.
- [ ] **Step 5: Commit** `feat(ui): transações no estilo Musgo`.

### Task 7: Cartões e contas, orçamentos e metas

**Files:**
- Modify: `app/cards/page.tsx`, `app/budgets/page.tsx`, `components/budgets/BudgetCard.tsx`, `components/budgets/BudgetForm.tsx`, `app/goals/page.tsx`, `components/goals/GoalCard.tsx`, `components/goals/GoalForm.tsx`

**Interfaces:**
- Consumes: tokens, `Icon`.

- [ ] **Step 1: Cartões e contas:** cada cartão de crédito vira cartão visual com final, fatura e vencimento, fundo em degradê verde-musgo sutil (`linear-gradient(135deg,#2f4637,#1a271e)` no escuro; `#e8dfc6→#d8cca8` no claro, via variáveis de tema) e texto em `font-mono`; contas e PIX em cards `bg-card`; formulário nos tokens.
- [ ] **Step 2: Orçamentos:** `BudgetCard` com barra fina (6px) `bg-line` com preenchimento `bg-gold`; estourado = preenchimento `bg-gold` + selo "Estourou" em `bg-chip text-gold`; sem vermelho; `BudgetForm` e página nos tokens.
- [ ] **Step 3: Metas:** `GoalCard` com barra de progresso e porcentagem em `font-mono`; meta concluída em `text-pos`; `GoalForm` e página nos tokens.
- [ ] **Step 4: Verificação estática** (mesmo `grep`, em `app/cards app/budgets app/goals components/budgets components/goals`). Esperado: nenhuma linha, exceto o degradê do cartão visual (pelo `linear-gradient` inline/variável, não por classe `bg-gradient`).
- [ ] **Step 5: Verificação no navegador:** as três telas nos dois temas e em 375px; orçamento acima do limite e meta com 0% e 100% legíveis. `tsc` e `npm test` verdes.
- [ ] **Step 6: Commit** `feat(ui): cartões, orçamentos e metas no estilo Musgo`.

### Task 8: Importar (CSV e print)

**Files:**
- Modify: `app/import/page.tsx`, `components/import/PrintImport.tsx`

**Interfaces:**
- Consumes: tokens, `Icon`.

- [ ] **Step 1: Página e abas** CSV/print em estilo Musgo (aba ativa invertida `bg-ink text-page`); área de envio com borda tracejada `border-line`, hover `border-gold`, `Icon upload`.
- [ ] **Step 2: PrintImport:** tabela editável de leitura nos tokens; linha repetida riscada em `text-mute line-through`; aviso de privacidade em `bg-chip`; erros e avisos em `text-gold`; contadores e botões nos tokens; manter todos os `aria-label`, textos de 429/limite e comportamento atual.
- [ ] **Step 3: Verificação estática** (mesmo `grep`, em `app/import components/import`). Esperado: nenhuma linha.
- [ ] **Step 4: Verificação no navegador:** as duas abas nos dois temas e 375px; enviar `statement.png` do scratchpad (leitura real com Gemini local) e conferir tabela, riscado de repetidos e botões. `tsc` e `npm test` verdes.
- [ ] **Step 5: Commit** `feat(ui): importação de CSV e print no estilo Musgo`.

### Task 9: Varredura final e guarda contra regressão

**Files:**
- Create: `tests/unit/no-legacy-colors.test.ts`
- Modify: qualquer arquivo de `app/` ou `components/` que o teste apontar

- [ ] **Step 1: Teste de guarda:** varre recursivamente `app/` e `components/` (`.tsx`/`.ts`) e falha se achar `\b(?:bg|text|border|ring|from|to|via|fill|stroke|divide|outline)-(?:slate|gray|zinc|neutral|stone|blue|indigo|purple|violet|sky|cyan|teal|emerald|green|rose|red|pink|amber|yellow|orange|lime|fuchsia)-\d`, `bg-gradient`, ou `\bdark:` fora de uma lista de exceções vazia; a mensagem de falha lista arquivo:linha.
- [ ] **Step 2: Rodar `npx vitest run tests/unit/no-legacy-colors.test.ts`.** Esperado: PASS (se falhar, migrar o que sobrou nos arquivos apontados para os tokens e rodar de novo).
- [ ] **Step 3: Suite e build completos:** `npx tsc --noEmit`; `npm test`; `npx next build --webpack`. Esperado: tudo verde (o build precisa de rede para `next/font/google`).
- [ ] **Step 4: Passada visual final** de todas as telas, claro e escuro, 1280px e 375px; confirmar com o botão que nenhuma tela "fica no tema do sistema" e que recarregar mantém a escolha.
- [ ] **Step 5: Atualizar a nota do vault** `projetos/ativos/controle-financeiro.md` (status do redesign) e commitar `chore(ui): guarda contra cores legadas e varredura final`.
