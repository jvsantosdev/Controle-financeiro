# Redesign "Musgo" e correção do tema claro/escuro

Data: 2026-12-02 · Status: aguardando aprovação do João

## Intenção e por quê

O João quer que o Finflow deixe de parecer "feito por IA": hoje é o visual padrão do Tailwind (branco/cinza, azul, roxo, degradê esmeralda→turquesa, fonte do sistema). Ele escolheu a direção **B, "Musgo"**, de uma comparação de 3 mockups (Pedra, Musgo, Jornal), e pediu que ela tenha **elementos que remetam a finanças**. A inspiração são sites de marca com cara de revista: cores de terra, títulos serifados grandes, muito espaço.

Ele também quer corrigir o botão de tema, que "não muda".

**Causa do bug do tema (confirmada no código):** o app usa Tailwind 4, em que `dark:` segue por padrão o tema do sistema operacional (`prefers-color-scheme`), não a classe `.dark` que o `next-themes` aplica. Falta `@custom-variant dark` em `app/globals.css`. Resultado: o botão só troca `--background`/`--foreground` do `body`; todos os ~430 usos de `dark:` nas telas seguem o Windows.

## Objetivos

- Identidade visual própria em **todas** as telas: Início/landing (`app/page.tsx`), login, cadastro, dashboard, transações (lista, nova, detalhe), cartões e contas, orçamentos, metas, importar (CSV e print).
- Tema claro e escuro **na mesma linha visual**, trocados de verdade pelo botão (e respeitando o sistema na primeira visita).
- Elementos de finanças: gráfico de evolução do saldo (sparkline) ao lado do saldo, variação vs. mês anterior, setas de entrada/saída, rosca de gastos por categoria, metas com barra de progresso, cartão com final/fatura/vencimento, ícones por categoria nas transações, valores em fonte mono estilo extrato, fita de resumo (entradas, saídas, % economizado).
- Acessibilidade: contraste mínimo AA para texto em ambos os temas; foco visível.

## Não objetivos

- Nenhuma mudança de comportamento, rotas de API, banco ou regras de negócio.
- Sem trocar de biblioteca de UI nem de gráficos (continua Recharts); sem novas dependências além de `next/font` (já vem com o Next).
- Sem animações elaboradas nem páginas novas. A versão para celular continua funcionando como hoje (responsivo), sem redesenho próprio.

## Anti-objetivos (seria fracasso mesmo funcionando)

- Qualquer azul, roxo, índigo, ciano ou degradê de decoração restando na interface. (Exceção: o fundo do cartão de crédito, um degradê verde-musgo sutil, como no mockup.)
- Tema que só "meio troca" (parte do app seguindo o sistema, parte o botão).
- Visual que volte a parecer template: cards todos iguais, sombras azuladas, cantos 100% arredondados em tudo.

## Restrições

- Next 16 (`--webpack`), React 19, Tailwind 4, `next-themes` com `attribute="class"`. O `AGENTS.md` do repo manda conferir `node_modules/next/dist/docs` antes de usar APIs do Next (inclui `next/font`).
- Os 214 testes, `tsc` e `next build` devem continuar passando. O CI roda só testes; o build roda na Vercel.
- Valores de dinheiro seguem em centavos/`Intl` como hoje; só a apresentação muda.
- O build local de `next/font/google` precisa de rede; na Vercel funciona.

## Abordagens consideradas

1. **Remapear a paleta do Tailwind** (sobrescrever `slate`, `emerald`, `blue`... no `@theme` com as cores musgo) e só consertar o `dark:`. *Mínimo de código, mas é gambiarra:* continuam centenas de pares `bg-x dark:bg-y` e nomes de cor mentirosos (`blue-600` que é dourado), e o visual fica preso ao que o Tailwind já tinha.
2. **Tokens semânticos** (escolhida): variáveis CSS por tema (`--bg`, `--side`, `--card`, `--ink`, `--mute`, `--line`, `--gold`, `--pos`, `--chip`) expostas como utilitários (`bg-surface`, `text-ink`, `text-muted`, `border-line`, `text-gold`, `text-pos`...). O tema muda a variável, então **some a necessidade de `dark:`** nas telas. Migra-se cada tela dos pares slate/azul/esmeralda para os tokens. Mais trabalho, mas resolve o bug pela raiz e deixa trocar a paleta no futuro editando um arquivo.
3. **Reescrever com um kit de componentes** (shadcn/ui ou similar). Visual consistente de fábrica, mas é a "cara de template" que ele quer evitar, e é trabalho muito maior para um app que já funciona.

Escolha: **2**, por decisão do João ao aprovar a direção e minha recomendação de abordagem (a tabela acima é minha escolha técnica).

## Desenho

### Tema (correção)
- `app/globals.css`: `@custom-variant dark (&:where(.dark, .dark *));` para qualquer `dark:` restante continuar funcionando durante a migração, e as variáveis de tema em `:root` (claro) e `.dark` (escuro).
- `ThemeToggle`: interruptor discreto no topo (como no mockup); alterna claro/escuro e lembra a escolha (`next-themes`); primeira visita segue o sistema (**minha escolha:** manter `defaultTheme="system"`).

### Paleta (do mockup aprovado)
| Token | Escuro | Claro |
|---|---|---|
| bg (fundo) | #1D2820 | #F1ECDF |
| side (menu lateral) | #16201A | #E7E0CE |
| card | #243228 | #FAF6EA |
| ink (texto) | #ECE5D3 | #1D2820 |
| mute (texto secundário) | #9AA595 | #566052 |
| line (bordas) | #33443A | #D9D1BB |
| gold (saídas, destaque) | #D9A441 | #855608 |
| pos (entradas, positivo) | #8FBF8A | #2D6535 |
| chip (selos, ícones) | #2C3D31 | #E6DFCA |

Contraste AA (>= 4,5) verificado por cálculo para ink/mute/gold/pos sobre bg, card e side nos dois temas. Os valores do tema claro de mute, gold e pos foram escurecidos em relação ao mockup (que dava 3,4 a 4,4) para passar; o teste de tokens (plano, Task 1) trava isso.

### Tipografia
- Títulos e valor grande: **Newsreader** (serifa, itálico no saldo), via `next/font/google`.
- Texto de interface: **DM Sans**. Valores, extratos e números pequenos: **JetBrains Mono** com `letter-spacing` levemente negativo.
- Remover a dependência de `font-family: system-ui` do `globals.css` e as variáveis Geist não usadas.

### Componentes e telas
- **AppShell:** menu lateral com ícones de traço, item ativo invertido (fundo `ink`, texto `bg`), logo "finflow" em serifa itálica com o símbolo de moeda; no celular, o mesmo menu em gaveta como hoje.
- **Cards:** fundo `card`, raio 14px, sem sombra azulada (sem sombra ou sombra neutra quase invisível); bordas `line` só onde separam conteúdo.
- **Dashboard:** saldo do mês grande em serifa itálica + sparkline do saldo e selo de variação vs. mês anterior; entradas/saídas com setas; rosca de categorias (substitui o gráfico atual, mesma fonte de dados); últimas transações com ícone por categoria e linhas pontilhadas; fita de resumo no rodapé.
- **Gráficos Recharts:** cores vindas dos tokens (lidas de `getComputedStyle` ou classes `fill-*`), para acompanhar o tema. Paleta de categorias em tons de dourado/verde/terra, sem azul/roxo.
- **Metas/Orçamentos:** barras de progresso finas (6px) em `gold`; alerta de orçamento estourado em `gold` forte, não vermelho vivo.
- **Cartões e contas:** cartão visual com final, fatura e vencimento; degradê verde-musgo sutil é permitido só aqui.
- **Formulários, tabelas, login/cadastro, importar (CSV e print):** mesmos tokens; campos com fundo `card`, borda `line`, foco em `gold`; botão primário `ink` sobre `bg`; botão destrutivo mantém distinção clara (usar `gold` escuro com texto, não vermelho puro).
- **Landing (`app/page.tsx`):** repensada no mesmo estilo (título serifado grande, muito espaço).

### Ícones de categoria
Mapa simples categoria→ícone (mercado, transporte, saúde, lazer, moradia, outros) com um padrão para o que não casar. Conjunto de SVGs inline próprio, sem nova dependência.

## Verificação (definição de pronto)
1. `npx tsc --noEmit` limpo; `npm test` (214) verde; `next build` ok.
2. Busca no código: **zero** ocorrências de `blue-`, `indigo-`, `purple-`, `violet-`, `sky-`, `cyan-`, `teal-`, `bg-gradient` (exceto o cartão), e nenhum par `dark:` restante nas telas migradas (ou justificado).
3. Conferência no navegador, **cada tela nos dois temas**, desktop e celular: o botão troca de fato todo o app; nada ilegível; recarregar mantém a escolha.
4. Teste manual com dados de verdade do João fica com ele após o deploy (merge na `main` = produção).

## Deixado ao implementador
Nomes exatos dos tokens/utilitários, estrutura de arquivos dos novos componentes (sparkline, rosca, ícones), tamanhos/espaçamentos finos, ordem de migração das telas (sugestão: tema + tokens + AppShell → dashboard → demais), e pequenos ajustes de copy dos rótulos.

## Minhas escolhas (para conferir)
- Manter o tema padrão = sistema.
- Abordagem 2 (tokens semânticos), em vez de remapear a paleta.
- Ícones SVG próprios, sem biblioteca nova.
- Vermelho puro eliminado: saídas e alertas em dourado.
- Sem redesenho específico para celular.
