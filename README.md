# Finflow — Controle Financeiro

[![CI](https://github.com/jvsantosdev/Controle-financeiro/actions/workflows/ci.yml/badge.svg)](https://github.com/jvsantosdev/Controle-financeiro/actions/workflows/ci.yml)

Gerenciador financeiro pessoal: lançamentos, cartões, orçamentos, metas e um painel com os seus dados reais.

**App no ar:** https://controle-financeiro-joaovs.vercel.app

![Dashboard do Finflow](docs/images/dashboard.png)

> Os dados do print são fictícios.

## O que o app faz

- **Transações**: entradas e saídas com categoria e método de pagamento.
- **Cartões e contas**: com dia de fechamento da fatura e dia de vencimento.
- **Orçamentos mensais** por categoria, com barra de progresso.
- **Metas de poupança**: definição e acompanhamento.
- **Dashboard com dados reais**: resumo do mês, gráficos e últimas transações, calculados do seu banco.
- **Importação de CSV**, inclusive o formato do Excel em português: separador `;`, BOM no início do arquivo e valores negativos.
- **Isolamento por usuário**: cada pessoa só enxerga e altera os próprios dados (coberto por testes de integração).
- **Leitura de print**: importa transações a partir de um print do extrato (veja a seção abaixo).
- Modo claro/escuro, layout responsivo e formatação pt-BR (R$ e dd/mm/aaaa).

> Projeto em desenvolvimento ativo; a fase 2 prevê um assistente (bot) para ajudar a organizar as finanças.

## Stack

Next.js 16 (App Router), TypeScript, Tailwind CSS, NextAuth 4 (credenciais, JWT), Prisma 6 + PostgreSQL, Zod, Recharts, Vitest. Produção na Vercel com banco no Neon.

## Leitura de print

Você envia um print do extrato ou da fatura e o app sugere as transações para você revisar e confirmar antes de salvar. A leitura usa a API do Gemini (`@google/genai`).

> **Privacidade:** na camada gratuita do Gemini, o Google pode usar o conteúdo enviado para melhorar os modelos. Não envie prints com dados sensíveis (número de conta, CPF, nome completo de terceiros). Em produção, o ideal é uma chave com faturamento ativado.

Variáveis de ambiente (modelo em `.env.example`):

- `GEMINI_API_KEY`: chave da API do Gemini. Sem ela, o recurso fica indisponível.
- `GEMINI_MODEL`: modelo usado na leitura (padrão do `.env.example`).
- `PRINT_DAILY_GLOBAL_LIMIT`: teto diário de leituras somando todos os usuários.
- `DIRECT_URL`: conexão direta com o banco, usada pelo Prisma nas migrações (no Neon, a URL **sem** `-pooler`).

Limites: 20 leituras por dia por usuário, o teto global diário acima e imagens de até 4 MB.

## Rodando localmente

Precisa de Node.js 24 e Docker. O Postgres roda em Docker na porta **5433** (para não colidir com um Postgres local na 5432), com dois bancos: `finflow_dev` e `finflow_test`.

```bash
npm install
cp .env.example .env            # DATABASE_URL aponta para finflow_dev; ajuste NEXTAUTH_SECRET
npm run db:up                   # sobe o Postgres
npx prisma migrate deploy       # aplica as migrações no finflow_dev
npm run dev                     # http://localhost:3000
```

## Testes

```bash
npm run db:up
npm run db:test:migrate         # aplica as migrações no finflow_test (uma vez)
npm test
```

Os testes usam `.env.test` (commitado de propósito: só tem valores de teste, sem segredo) e **abortam se o banco não terminar em `_test`**, para nunca tocar em dados de desenvolvimento ou produção. São testes de integração contra um Postgres real, sem mock do Prisma. O CI roda o mesmo (`.github/workflows/ci.yml`).

## Produção

Deploy automático na Vercel a cada push, com as variáveis `DATABASE_URL`, `NEXTAUTH_URL` e `NEXTAUTH_SECRET` (mais as da leitura de print, abaixo).

O build (`npm run build`, via `scripts/vercel-build.mjs`) roda `prisma generate`, depois `prisma migrate deploy` **somente** quando `VERCEL_ENV=production`, e por fim `next build`. Previews e builds locais nunca migram o banco.

A migração inicial (`0_init`) representa o schema que já existe no Neon. Para o Prisma tratá-la como aplicada, sem rodar nada no banco, o João executa por conta própria, **antes do merge** (o merge na `main` é o deploy de produção, e o build de produção passa a rodar `migrate deploy`).

Use a URL do Neon **sem** `-pooler` (conexão direta) em `$NEON_DIRECT`. O `schema.prisma` declara `directUrl = env("DIRECT_URL")`, e os comandos `migrate` do Prisma usam essa variável. Como a CLI carrega o `.env` local mas não sobrescreve variáveis já definidas no shell, é preciso definir **as duas** na linha de comando; senão o comando lê o `DIRECT_URL` do `.env` e age no banco local (ou falha com P1012), e o Neon nunca é baselinado (o primeiro `migrate deploy` em produção falharia com P3005).

```bash
# 1. Conferir o schema do Neon contra o schema ANTERIOR a esta feature
git show main:prisma/schema.prisma > /tmp/schema-main.prisma
npx prisma migrate diff --from-url $NEON_DIRECT --to-schema-datamodel /tmp/schema-main.prisma --script
# esperado: diff vazio

# 2. Marcar a migração inicial como já aplicada
DATABASE_URL=$NEON_DIRECT DIRECT_URL=$NEON_DIRECT npx prisma migrate resolve --applied 0_init
```

(Com o schema desta feature, o diff do passo 1 mostraria só a coluna `purchaseTime` e a tabela `PrintReading`, que a migração seguinte cria.)

Depois disso, `prisma migrate deploy` aplica apenas migrações novas.

### Checklist antes do merge do branch `feat/leitura-de-print`

1. Rodar os dois comandos do baseline acima (diff e `migrate resolve --applied 0_init`).
2. Cadastrar na Vercel:
   - `GEMINI_API_KEY`;
   - `DIRECT_URL`: a URL do Neon **sem** `-pooler` (as migrações precisam de conexão direta);
   - opcionalmente `GEMINI_MODEL` e `PRINT_DAILY_GLOBAL_LIMIT` (padrão: 200 leituras por dia no total; cada usuário tem 20 por dia).
3. Conferir que o projeto da Vercel **não** tem um *Build Command* personalizado sobrescrevendo `npm run build`; senão a migração nunca roda.
4. Evitar abrir Preview deploys deste branch apontando para o banco de produção: as colunas novas só existem depois que a produção migrar, então o Preview quebraria até lá.

## Segurança

- Senhas com hash (bcrypt); o login responde com a mesma mensagem para email inexistente e senha errada.
- Rotas protegidas por sessão; toda consulta é filtrada pelo usuário logado.
- Validação de entrada com Zod.

## Licença

MIT
