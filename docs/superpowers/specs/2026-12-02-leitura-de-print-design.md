# Finflow: leitura de print (fase 2, parte 1)

## Intenção

O João quer mandar um **print** para o Finflow e deixar o "bot" ler o que foi gasto e já categorizar, sem digitar nada. É a primeira peça do "bot de organização" da fase 2.

Dois usos, ambos importantes:

- **No dia a dia:** print de uma compra só (comprovante de Pix, de cartão, de app). Gera 1 transação.
- **No fim do mês:** print da fatura do cartão ou do extrato inteiro. Gera uma lista de transações.

O app também é portfólio: recrutadores criam conta e testam. A funcionalidade precisa funcionar bem nesse cenário e mostrar IA de verdade.

## Objetivos

1. **Upload de print → lista de gastos sugeridos.**
   - Cada item traz descrição (o local da compra), valor, data, tipo (entrada/saída) e categoria sugerida.
   - Um print com 1 compra devolve 1 item; uma fatura devolve vários.
2. **Conferência antes de gravar,** no mesmo espírito da prévia do CSV.
   - Uma tabela editável: dá para corrigir qualquer campo, desmarcar linhas e confirmar.
   - Nada é gravado sem a confirmação do usuário.
   - Ao confirmar, grava tudo numa transação do banco, ou nada.
3. **Categoria sugerida a partir das categorias do próprio usuário.**
   - O modelo recebe a lista das categorias que o usuário já usa (das transações e dos orçamentos, deduplicadas por `categoryKey`).
   - Ele escolhe uma delas. Só propõe uma categoria nova quando nenhuma serve, e ela passa por `normalizeCategory`.
4. **Gasto repetido não entra** (decisão do João).
   - Repetido = mesma **data**, mesmo **horário**, mesmo **valor** e mesmo **local** de uma transação que o usuário já tem (decisão do João: dois cafés iguais em horários diferentes são duas compras).
   - Para isso, a transação passa a guardar o **horário** da compra quando o print mostra (campo novo e opcional, `HH:MM`; o valor da data continua só-dia ao meio-dia UTC). Lançamentos manuais e CSV continuam sem horário.
   - *Decisão do Claude:* quando um dos dois lados não tem horário (fatura costuma não mostrar; lançamentos antigos não têm), a comparação usa só data + valor + local e trata como repetido. Mesmo assim o usuário pode **remarcar** a linha na conferência, e aí ela entra.
   - O "local" é comparado de forma tolerante: "IFD*IFOOD RESTAURANTE" deve bater com "iFood". Regra exata fica para quem implementar (ver abaixo).
   - Na conferência, o item repetido aparece riscado com o aviso "já lançado" e desmarcado, em vez de sumir sem explicação.
   - Também vale dentro do mesmo print: se o mesmo gasto (com o mesmo horário) aparecer duas vezes na lista, conta uma vez só.
   - Na confirmação, o servidor repete a checagem de repetidos (o usuário pode ter lançado algo entre a leitura e a confirmação). Item que o usuário remarcou vem com um sinal de "gravar mesmo assim" e não é barrado; repetido sem esse sinal é descartado, e a resposta informa quantos ficaram de fora.
5. **Linhas que não são gasto novo** (decisão do João):
   - "Pagamento de fatura" / "Pagamento recebido": aparecem na conferência como "ignorado: pagamento de fatura" e não entram (senão a mesma compra conta duas vezes).
   - Estorno: entra como **entrada** (INCOME).
   - Parcela ("PARC 03/10"): entra com o número da parcela na descrição ("Loja X (3/10)"), para cada parcela ser distinta e não virar "repetido".
   - A IA classifica cada linha (compra, estorno, pagamento de fatura) e informa a parcela quando houver; isso faz parte do formato de saída validado com Zod.
6. **Status:** todo item vem como **pago** (PAID). Na conferência há um seletor para trocar todos de uma vez (útil em fatura ainda aberta) e ajuste linha a linha (decisão do João).
7. **Limite de uso por usuário:** 20 leituras de print por dia (dia de Brasília, `monthRangeSP`/datas do `lib/finance/dates.ts`).
   - Motivo: a cota gratuita da IA é por chave, ou seja, compartilhada por todos os usuários; um recrutador curioso não pode esgotar a cota de todo mundo.
   - Ao estourar, a rota responde **429** com mensagem clara ("Você já leu 20 prints hoje. Tente amanhã.").
   - *Decisão do Claude:* como contas são criadas na hora, há também um **teto geral diário** para o app inteiro (configurável por variável de ambiente, por exemplo `PRINT_DAILY_GLOBAL_LIMIT`, abaixo da cota gratuita do Google). Estourado, 429 com "A leitura de prints atingiu o limite de hoje. Tente amanhã."

## Não-objetivos

- Chat com o bot, conversa ou comandos em linguagem natural (vem depois, na fase 2).
- Ler PDF da fatura (só imagem: PNG, JPEG, WEBP).
- Guardar a imagem. Ela é lida e descartada; nada vai para o banco ou para storage.
- Vários prints de uma vez num mesmo envio (um print por vez; dá para mandar outro em seguida).
- Identificar o método de pagamento pelo print. Na conferência, o usuário pode escolher um dos seus métodos para todos os itens.

## Anti-objetivos

- **A IA gravar sozinha.** Todo item passa pela conferência.
- **Duplicar gastos** já lançados quando a fatura do mês chega depois dos prints avulsos.
- **Inventar categorias** a cada leitura ("Mercado", "Supermercado", "Compras mercado"), bagunçando gráficos e orçamentos.
- **Custo.** O João não quer gastar nada: só camada gratuita.
- **Vazar a chave da API** para o navegador. A chamada à IA acontece só no servidor.
- Testes que dependem da IA de verdade para passar (lentos, instáveis e gastam cota).

## Restrições

- Stack atual: Next.js 16.4 (App Router, `--webpack`; consultar `node_modules/next/dist/docs/` antes de usar uma API do Next), React 19, Prisma 6, Postgres (Neon em produção, Docker no local), NextAuth 4, Zod 4, Vitest, deploy na Vercel.
- Convenções da fase 1 continuam: valores em **centavos** (`Int`); datas só-dia gravadas ao **meio-dia UTC**; mês em America/Sao_Paulo; rotas com o helper `route()` (401/400/404); lógica de negócio em funções puras em `lib/finance/*`.
- Tamanho máximo do print: **4 MB** no envio. A Vercel recusa corpo de requisição acima de ~4,5 MB. *Decisão do Claude:* o navegador reduz imagens maiores que isso (lado maior até ~2000 px, JPEG de alta qualidade) antes de enviar, para não perder legibilidade de fatura.
- **IA: Google Gemini, camada gratuita da API** (escolha do João; detalhes em Abordagens).
  - A chave fica em `GEMINI_API_KEY`, no `.env` local e nas variáveis da Vercel (o João cria a chave no Google AI Studio e cadastra na Vercel; o Claude não recebe a chave de produção).
  - Na camada gratuita, o Google **usa os dados enviados para melhorar os produtos** (confirmado na página de preços em 02/12/2026). O João sabe disso; a tela de leitura mostra um aviso curto sobre isso.
  - A assinatura Google AI Pro do João **não** dá cota de API (a documentação não menciona isso).
  - Os limites exatos da camada gratuita aparecem no AI Studio da conta; conferir ao criar a chave.
- **Mudança de schema:** o limite diário precisa guardar as leituras feitas (ver "Decidido no desenho"). É a primeira migração depois da `0_init`, então:
  - **Pré-requisito:** o João precisa ter rodado em produção os dois comandos do README da fase 1 (`migrate diff` e `migrate resolve --applied 0_init`). Até 02/12/2026 isso ainda está pendente.
  - O build da Vercel passa a rodar `prisma migrate deploy` (previsto na fase 1 para a primeira mudança de schema).
  - *Decisões do Claude:* o `migrate deploy` roda **só no deploy de produção** (`VERCEL_ENV=production`), para um deploy de Preview nunca migrar o banco de produção. Usar uma URL direta (sem pooler) do Neon para a migração (`directUrl` no Prisma). Essa parte só vai ao ar depois que o João rodar os dois comandos do baseline; até lá, o código pode ser desenvolvido e testado no local.
  - Mudanças de schema: tabela de leituras (limite diário) e horário opcional na transação. Ambas compatíveis com os dados atuais (nada é reescrito).

## Abordagens consideradas

1. **Modelo com visão, numa chamada só (escolhida).** A imagem vai junto com a lista de categorias do usuário; volta um JSON estruturado com os itens já categorizados. É o menos código, lê bem print de celular (tema escuro, ícones, "R$") e é "IA de verdade" para o portfólio.
2. OCR gratuito (Tesseract) + IA só para categorizar. Um pouco mais barato, mas o OCR erra muito em print de app e ainda precisa da IA: mais código, resultado pior.
3. OCR + regras, sem IA. Custo zero, mas quebra a cada layout de banco e a categorização vira dicionário de palavras-chave. Deixa de ser o "bot".

Provedor, para a abordagem 1, com o requisito de custo zero do João:

- **Google Gemini, camada gratuita (escolhido).** Lê imagem, devolve JSON estruturado. Modelos Flash atuais estão como "Free of charge" na página de preços (3.8 Flash, 3.6 Flash, 3.5 Flash-Lite; só o 3.5 Flash-Lite tem entrada de imagem confirmada na página). Contras: cota compartilhada entre os usuários; dados usados pelo Google na camada gratuita.
- Groq, camada gratuita (Llama com visão): rápido, mas tende a ler pior valores e datas em print de banco.
- Ollama local: grátis e privado, mas não roda na Vercel; a funcionalidade não existiria no app publicado.
- Claude (Anthropic): a primeira proposta do Claude; descartado por ter custo por print.

## Decidido no desenho

- **A parte da IA fica isolada** em `lib/ai/` atrás de uma função como `readReceiptImage(image, categories) → itens`. Trocar de provedor (se a cota acabar ou as regras mudarem) mexe só ali.
- **Saída da IA validada com Zod** antes de chegar ao usuário. Valor em centavos inteiros; data em `YYYY-MM-DD`; item que não passar na validação vira aviso na conferência, não erro da leitura inteira.
- **Datas sem ano** (comum em fatura: "15/11"): a IA recebe a data de hoje e infere o ano; data no futuro em relação a hoje volta um ano.
- **Fluxo em duas rotas:**
  - `POST /api/import/print` (multipart, campo `file`): checa o limite, chama a IA, marca repetidos e devolve os itens sugeridos. Não grava transações.
  - `POST /api/import/print/confirm` (JSON): recebe os itens conferidos, valida com Zod, refaz a checagem de repetidos e grava tudo numa transação do banco.
- **Contagem do limite diário:** uma tabela nova (por exemplo `PrintReading { id, userId, createdAt }`), contando as leituras do dia de Brasília. Conta toda leitura que chegou à IA, mesmo que o usuário não confirme.
- **Tela:** dentro da página de importação que já existe (`app/import/page.tsx`), uma segunda opção "Ler print" ao lado do CSV, com a tabela de conferência.
- **Erros da IA** (cota do Google esgotada, timeout, imagem ilegível, nenhum gasto encontrado) viram mensagens claras para o usuário, sem 500 genérico.
- **Testes:**
  - lógica pura (detecção de repetidos, inferência de ano, montagem da lista de categorias, validação da saída da IA) com testes unitários;
  - rotas com testes de integração no Postgres em Docker, como na fase 1, com a função de `lib/ai/` substituída por um falso que devolve itens fixos;
  - nenhum teste automático chama a IA de verdade.

## Fica para quem implementar

- Qual modelo Gemini usar: testar com prints reais (comprovante de Pix, fatura) e escolher o Flash gratuito que ler melhor; conferir na documentação que ele aceita imagem na camada gratuita.
- SDK do Google e formato da saída estruturada: seguir a documentação oficial atual do Gemini.
- Regra exata do "mesmo local" (normalizar com `categoryKey`, tirar prefixos de adquirente como "IFD*", "PAG*", e comparar por contém/semelhança).
- Texto do prompt enviado à IA.
- Layout da tabela de conferência, seguindo o visual atual do app.
