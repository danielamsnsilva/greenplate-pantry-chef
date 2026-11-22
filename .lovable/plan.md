# IA no GreenChef: identificação da planta e chef que gera e conversa

Motor: IA incluída na Lovable (sem chave; utilização gratuita mensal, acima disso gasta créditos do espaço de trabalho).

## O que muda para quem usa

1. **Scanner com IA real**
   - "Fotografar"/"Galeria" envia a foto e a IA devolve: nome comum, nome científico, nível de confiança, estado de segurança (Segura, Segura com restrições, Tóxica, Desconhecida), regra térmica obrigatória, características botânicas observadas e aviso crítico.
   - Se a planta já existir no catálogo, usa-se a ficha do catálogo; se não, é guardada como planta nova com a foto.
   - Se a confiança for baixa ou houver mais de uma planta na imagem, o resultado é "Desconhecida" e pede-se nova foto.
   - As "Simulações de teste" continuam disponíveis.
2. **Receita gerada pela IA**
   - Com a planta e os ingredientes da despensa, a IA cria título, tempo, dificuldade, ingredientes e passos, com o passo de segurança térmica sempre em primeiro lugar.
   - Plantas tóxicas ou desconhecidas continuam bloqueadas antes de chamar a IA.
   - O registo de auditoria guarda o pedido enviado e a resposta da IA.
3. **Chat com o chef**
   - As mensagens passam a ser respondidas pela IA, com a receita atual como contexto (substituições, dúvidas, ajustes de porções).
   - Se a IA alterar a receita, a receita guardada é atualizada.
   - Pedidos para saltar a regra térmica ou usar plantas tóxicas são sempre recusados com aviso de segurança.
4. **Erros**: mensagens claras quando o limite de utilização ou os créditos acabam, sem perder o que já foi escrito.

## Detalhes técnicos

- Instalar `@lovable.dev/ai-gateway`, confirmar modelos com `listModels()` e gerar tipos para o modelo de texto/visão por omissão (`openai/gpt-6-astra`, superfície Responses, com entrada de imagem).
- `src/lib/ia.functions.ts` (todas com `requireSupabaseAuth`):
  - `identificarPlanta({ imagemBase64 })`: valida tamanho/tipo, pede saída JSON estruturada, normaliza o estado de segurança e faz correspondência por nome científico com `plantas`; insere planta nova se não existir.
  - `submeterPedido` (existente): passa a chamar a IA para gerar a receita em JSON validado por zod; reaplica `validarPedido` e força o aviso térmico no passo 1.
  - `conversarChef({ receitaId, mensagens })`: devolve resposta e, opcionalmente, receita atualizada; regras de segurança no prompt de sistema e verificação no servidor.
- Migração: política de INSERT em `plantas` para autenticados (plantas novas identificadas), coluna `criada_por`.
- `ScannerScreen` chama `identificarPlanta` com a foto; `App` aceita qualquer planta (não só as 2 de exemplo) usando o código da planta devolvida.
- `RecipeChatScreen` troca as respostas simuladas por `conversarChef`.
- Tratamento de `RateLimitError`/`PaymentRequiredError` com mensagens em português.
- Testes: regra que recusa pedidos tóxicos/desconhecidos mantém-se; novo teste para a normalização do estado de segurança e para garantir que o aviso térmico fica no passo 1.
