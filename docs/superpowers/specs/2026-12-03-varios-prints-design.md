# Vários prints de uma vez (aprovado em 2026-12-03)

## Intenção
Na aba "Ler print", escolher várias imagens, ver cada uma na tela, tirar as repetidas ou erradas **antes** da leitura (sem gastar cota) e depois conferir e lançar tudo junto.

## Objetivos
- Selecionar ou arrastar várias imagens (até 20 na lista) e adicionar mais depois.
- Cada imagem aparece com miniatura, nome e um X para remover.
- O mesmo arquivo adicionado duas vezes não entra de novo.
- Leitura de uma imagem por vez, com progresso ("Lendo 2 de 3"). Cada imagem gasta 1 das 20 leituras do dia.
- Falha numa imagem não derruba as outras; ela fica marcada para tirar ou tentar de novo. Limite do dia estourado: para, e o que já foi lido permanece.
- Todos os lançamentos numa tabela só. O mesmo gasto em dois prints vem riscado e pode ser remarcado.
- Um botão grava tudo, até 200 lançamentos por vez.

## Fora do escopo
Mudanças no servidor, no banco ou no provedor de IA; PDF; leitura em paralelo.

## Abordagens
1. **Uma requisição por imagem, em sequência, reusando `/api/import/print`** (escolhida): sem mudar o servidor, falhas isoladas, progresso real.
2. Todas as imagens num pedido só: estoura o limite de corpo e de tempo da Vercel.

## Decisões do Claude
- O X numa imagem já lida remove também os lançamentos dela.
- "Ler" lê só as imagens ainda não lidas (novas ou que falharam), sem apagar edições já feitas na tabela.
- "Mesmo arquivo" = mesmo nome, tamanho e data de modificação.
