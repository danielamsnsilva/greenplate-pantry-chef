# Persistência de dados do GreenChef (segundo o diagrama de classes)

## O que muda para quem usa
- Ecrã de **entrar / criar conta** (email e palavra-passe). O scanner continua acessível sem conta; para gerar e guardar receitas pede-se a entrada.
- Cada pedido de receita (planta + ingredientes + confirmação de responsabilidade) fica guardado.
- A receita gerada fica guardada e pode ser marcada/desmarcada como **favorita**.
- Novo ecrã **Histórico** com as receitas do utilizador (filtro "só favoritas").
- As plantas (Dente-de-Leão, Cicuta) passam a vir da base de dados em vez de estarem fixas no código.
- Cada geração fica registada para auditoria (prompt enviado e resposta), visível só ao próprio utilizador.

## Estrutura de dados (Lovable Cloud)

```text
Utilizador (perfil) 1 ── submete ── 1..* PedidoReceita *.. 1 Planta
                     1 ── guarda ── 0..* Receita
PedidoReceita 1 ── origina ── 0..1 Receita
PedidoReceita 1 ── regista ── 1 RegistoAuditoria
```

| Tabela | Campos principais |
|---|---|
| perfis | id (= conta), nome, email |
| plantas | id, nome_comum, nome_cientifico, nivel_confianca, estado_seguranca (SEGURA, SEGURA_COM_RESTRICOES, TOXICA, DESCONHECIDA), regra_termica_obrigatoria, + campos de apresentação já usados (imagem, características) |
| pedidos_receita | id, utilizador_id, planta_id, lista_ingredientes (lista de texto), responsabilidade_confirmada, data_hora_pedido |
| receitas | id, utilizador_id, pedido_id (único), titulo, tempo_preparacao_min, dificuldade (FACIL, MEDIA, DIFICIL), ingredientes_formatados, passos_confeccao, aviso_termico_destacado, is_infusao_base, guardada_favoritos |
| registos_auditoria | id, pedido_id (único), prompt_enviado, resposta_bruta_llm (JSON), timestamp |

Regras de negócio aplicadas no servidor:
- `validarPedido`: recusa se a planta for TOXICA ou DESCONHECIDA, ou se a responsabilidade não estiver confirmada.
- `obterRegraTermica`/`obterAvisoTermico`: o aviso térmico da planta é sempre copiado para a receita quando existe.
- Cada utilizador só vê e altera os seus pedidos, receitas e registos; plantas são de leitura pública.

## Geração da receita
Por agora a receita continua a ser gerada a partir do modelo de exemplo atual (sem IA), mas o registo de auditoria já é criado com o "prompt" e a resposta, deixando tudo pronto para ligar IA real depois.

## Detalhes técnicos
- Ativar Lovable Cloud; uma migração com enums, as 5 tabelas, GRANTs, RLS (owner = auth.uid(); plantas SELECT para anon/authenticated), trigger que cria o perfil no registo, e INSERT das 2 plantas atuais.
- Server functions (`src/lib/greenchef.functions.ts`) com `requireSupabaseAuth`: `listarPlantas` (público), `submeterPedido` (valida + cria pedido, receita e auditoria numa operação), `alternarFavorita`, `consultarHistorico`.
- `src/routes/auth.tsx`, `src/routes/_authenticated/historico.tsx`; o fluxo atual em `/` passa a ler plantas via query e a chamar `submeterPedido` em vez do estado local; chat do chef mantém-se local.
- Testes vitest para `validarPedido` (tóxica recusada, sem confirmação recusada, segura aceite).
