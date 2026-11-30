# Finflow: polimento (fase 1)

## Intenção

O João quer **organizar o que já existe, corrigir os bugs e colocar testes**, para o Finflow ficar sólido e aguentar um recrutador criando conta e testando tudo. Nesta fase não entra funcionalidade nova.

Depois desta fase vem a fase 2: um "bot de organização" rodando dentro do app. Por isso, a lógica de negócio desta fase deve ficar em funções puras e reutilizáveis, que um bot possa chamar.

## Situação encontrada (30/11/2026)

- **O dashboard é falso.**
  - `app/api/dashboard/summary/route.ts` e `app/api/transactions/latest/route.ts` devolvem valores fixos ("Mock data for now"), com a checagem de usuário comentada.
  - `components/dashboard/IncomeExpenseChart.tsx` e `CategoryDistributionChart.tsx` usam `sampleData` fixo.
  - Resultado: todo usuário vê os mesmos números.
- **A importação de CSV não grava.** `app/api/import/csv/route.ts:123` tem um `// TODO: Actually import transactions` e responde sucesso sem gravar nada.
- **Sessão ausente/expirada responde 500.** `getCurrentUserId()` lança `Error('Not authenticated')`, e o `catch` genérico das rotas transforma isso em 500.
- **Método de pagamento de outro usuário é aceito.** Em transações (POST/PUT) e no CSV, `paymentMethodId` é aceito sem verificar se pertence ao usuário. No CSV, ainda por cima, a coluna "MétodoPagamento" é usada direto como id.
- **Redirecionamento após o login** para `controle-financeiro-dusky-seven.vercel.app`. Provavelmente é o `NEXTAUTH_URL` na Vercel apontando para um deploy antigo.
- **Categoria em texto livre:** "Mercado" e "mercado" contam como categorias diferentes nos gráficos e nos orçamentos.
- **Organização:**
  - duplicação entre `lib/auth.ts` e `lib/auth/`
  - `any` e tratamento de erro copiado em todas as rotas
  - sem `prisma/migrations` (o schema foi aplicado com `db push`)
  - nenhum teste e nenhum CI

Stack: Next.js 16.4 (App Router, `--webpack`), React 19.3, Prisma 6, PostgreSQL (Neon em produção), NextAuth 4 (credentials + JWT), Zod 4, Recharts 3, Tailwind 4. O `AGENTS.md` avisa que esta versão do Next tem mudanças incompatíveis: consultar `node_modules/next/dist/docs/` antes de usar uma API do Next.

## Objetivos

1. **Tudo o que a tela mostra vem dos dados do usuário logado.**
   - Cards do dashboard:
     - saldo = entradas − saídas pagas, desde o início
     - entradas e saídas do mês corrente
     - faturas a pagar = despesas pendentes em cartão de crédito
     - pendentes = quantidade de transações PENDING
     - métodos ativos = quantidade de métodos
   - Gráfico Receitas vs Despesas: últimos 6 meses, pagos.
   - Gráfico Gastos por categoria: mês corrente, despesas.
   - Últimas transações: as 5 mais recentes.
2. **O CSV importa de verdade.**
   - Tudo ou nada, numa transação do banco.
   - O método de pagamento é resolvido pelo **nome** entre os métodos do próprio usuário. Sem correspondência, fica sem método e vira um aviso no preview, não um erro.
3. **Segurança por usuário** em todas as rotas:
   - sem sessão → **401**
   - recurso de outro usuário → **404** (não revelar que existe)
   - `paymentMethodId` precisa ser do próprio usuário → **400** se não for
4. **Categorias consistentes:** normalizar na escrita (trim e capitalização da primeira letra, comparação sem acento/caixa ao agrupar), sem mudar o schema.
5. **Organização:**
   - lógica de negócio em `lib/finance/*` (funções puras, testáveis e reaproveitáveis pelo bot)
   - helper único de rota que padroniza 401, 400 (Zod), 404 e 500
   - remover a duplicação de auth e os `any` nas rotas
   - adotar `prisma migrate`, com uma migração inicial que corresponde ao banco atual
6. **Testes e CI:**
   - **Vitest**
   - testes unitários da lógica pura (`lib/finance`, `lib/creditCard`, validação)
   - testes de integração das rotas da API contra um **Postgres em Docker** (docker compose), com o banco limpo entre testes
   - GitHub Actions rodando lint, tipos e testes com um Postgres de serviço a cada push e PR
7. **README atualizado:** como rodar com Docker, como testar, o que o app faz, link do app no ar e prints.

## Não-objetivos

- Nada de funcionalidade nova: recorrência, parcelas, metas automáticas e IA ficam para a fase 2 (bot).
- Não é redesign visual: a UI fica como está, só passa a mostrar dados reais.
- Testes de ponta a ponta (Playwright) ficam para depois.

## Anti-objetivos

- Testes que passam com a funcionalidade quebrada (por exemplo, mockar o Prisma nas rotas: foi assim que o CSV "funcionava").
- Perder os dados da conta de teste que está em produção. Qualquer mudança de schema precisa ser compatível, e a migração inicial é marcada como já aplicada em produção (`migrate resolve`), não executada.
- Deixar o app quebrado na Vercel entre um commit e outro: cada etapa termina com o build passando.

## Restrições

- Postgres local em Docker (`docker-compose.yml` com um banco `dev` e um banco `test`). O João já tem o Docker instalado.
- Valores em **centavos** (`Int`), como já está no schema.
- Fuso: datas de "mês corrente" calculadas em America/Sao_Paulo.
- Produção continua no Neon e na Vercel. O `NEXTAUTH_URL` da Vercel é corrigido pelo João (configuração da conta). O plano só documenta o valor certo.

## Abordagens consideradas

1. **Lógica pura + integração da API num Postgres real (Docker) + CI.** ✅ Escolhida pelo João. É a que pega exatamente o tipo de bug encontrado (o CSV que não gravava).
2. Só lógica, com o Prisma mockado: rápida, mas o mock aceita qualquer coisa e o bug do CSV teria passado.
3. Abordagem 1 + Playwright de ponta a ponta: mais completa, mas dobra o custo. Fica para depois.

Banco: **Docker**, escolha do João (é o mesmo ambiente do CI). O Postgres local em `D:\PostgreSQL` não é usado.

## Decisões tomadas na revisão do desenho (decisões do Claude, para o João conferir)

- **Categorias já gravadas em produção não são reescritas.** A normalização vale na escrita e também na **leitura**: gráficos, resumo de orçamento e comparação orçamento × gasto agrupam por uma chave normalizada (sem acento, minúscula, trim). Assim "Mercado" e "mercado" já somam juntos, sem script nenhum mexendo nos dados de produção.
- **Produção e Prisma.** A fase 1 **não muda o schema**.
  - Cria-se a migração inicial (`prisma/migrations/0_init`) a partir do schema atual.
  - O João roda, com a URL do Neon, dois comandos documentados no README: um `migrate diff` para conferir se a produção bate com o schema e um `migrate resolve --applied 0_init`.
  - O Claude não recebe a URL de produção.
  - O build da Vercel continua só com `prisma generate`. `migrate deploy` no build fica para quando houver a primeira mudança de schema (fase 2).
- **CSV:**
  - Valor negativo ou marcado como "débito" vira **despesa com valor positivo**, ganhando da coluna "Tipo". Exportações de banco costumam vir assim.
  - Data ilegível é **erro da linha**, não vira "hoje".
  - Como a importação é tudo ou nada, o preview mostra essas linhas antes de importar.
- **Método de pagamento no CSV:** a busca pelo nome ignora maiúsculas e acentos. Se houver mais de um método com o mesmo nome, usa o criado primeiro e mostra um aviso no preview.
- **Dashboard:**
  - "Gastos por categoria" usa as despesas **pagas** do mês. É o mesmo critério do resumo de orçamento (`app/api/budgets/summary` filtra `status: 'PAID'`), para os dois números baterem. *Corrigido ao ler o código: a versão anterior deste item dizia que o orçamento contava as pendentes, e não conta.*
  - "Últimas transações" ordena por `date` desc e, no empate, por `createdAt` desc.
  - "Saldo" considera só as transações **pagas com data até hoje**.

## Fica para quem implementar

- Como chamar os handlers das rotas nos testes: importar e chamar o `GET`/`POST` com `NextRequest`, mockando só `getServerSession` para definir o usuário, ou outro meio equivalente que não mocke o Prisma.
- Os nomes exatos das funções em `lib/finance`.
- Regra exata de normalização das categorias, dentro do objetivo 4.
- A ordem das etapas, desde que cada uma termine com o build e os testes verdes.
