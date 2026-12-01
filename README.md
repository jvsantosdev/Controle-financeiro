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
- Modo claro/escuro, layout responsivo e formatação pt-BR (R$ e dd/mm/aaaa).

> Projeto em desenvolvimento ativo; a fase 2 prevê um assistente (bot) para ajudar a organizar as finanças.

## Stack

Next.js 16 (App Router), TypeScript, Tailwind CSS, NextAuth 4 (credenciais, JWT), Prisma 6 + PostgreSQL, Zod, Recharts, Vitest. Produção na Vercel com banco no Neon.

## Rodando localmente

Precisa de Node.js 20+ e Docker. O Postgres roda em Docker na porta **5433** (para não colidir com um Postgres local na 5432), com dois bancos: `finflow_dev` e `finflow_test`.

```bash
npm install
cp .env.example .env.local      # DATABASE_URL aponta para finflow_dev; ajuste NEXTAUTH_SECRET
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

Deploy automático na Vercel a cada push, com as variáveis `DATABASE_URL`, `NEXTAUTH_URL` e `NEXTAUTH_SECRET`.

A migração inicial (`0_init`) representa o schema que já existe no Neon. Para o Prisma tratá-la como aplicada, sem rodar nada no banco, o João executa por conta própria:

```bash
# 1. Conferir se o schema do Neon bate com o schema.prisma (esperado: diff vazio)
npx prisma migrate diff --from-url $NEON --to-schema-datamodel prisma/schema.prisma --script

# 2. Marcar a migração inicial como já aplicada
DATABASE_URL=$NEON npx prisma migrate resolve --applied 0_init
```

Depois disso, `prisma migrate deploy` aplica apenas migrações novas.

## Segurança

- Senhas com hash (bcrypt); o login responde com a mesma mensagem para email inexistente e senha errada.
- Rotas protegidas por sessão; toda consulta é filtrada pelo usuário logado.
- Validação de entrada com Zod.

## Licença

MIT
