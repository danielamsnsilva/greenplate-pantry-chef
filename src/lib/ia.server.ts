import { generateChatCompletion, GatewayError, RateLimitError, PaymentRequiredError } from "@lovable.dev/ai-gateway";

export const MODELO = "google/gemini-3.8-flash" as const;

/** Limite de tokens de saída da receita gerada (DC-04 / RNF03). */
export const LIMITE_TOKENS_RECEITA = 500;

/** Tokens extra pedidos à API para o raciocínio interno do modelo, que não conta para o limite da receita. */
const MARGEM_RACIOCINIO = 3500;

type Parte = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };

/** Contagem de tokens da resposta, guardada na auditoria para se perceber porque um pedido excedeu o limite. */
export type UsoIA = {
  finishReason: string | null;
  tokensResposta: number;
  /** "api" quando a API separa o texto do raciocínio; "estimativa" quando não separa (≈ 4 caracteres por token). */
  contagem: "api" | "estimativa";
  usage: unknown;
};

/** Erro de uma chamada à IA que guarda o texto bruto recebido (se houve), para a auditoria. */
export class ErroIA extends Error {
  constructor(mensagem: string, readonly bruto: string | null, readonly uso: UsoIA | null = null) {
    super(mensagem);
    this.name = "ErroIA";
  }
}

type Usage = {
  completion_tokens?: number;
  completion_tokens_details?: { reasoning_tokens?: number; text_tokens?: number };
} | null | undefined;

/**
 * Tokens do texto visível da resposta, sem o raciocínio interno do modelo.
 * Se a API não disser quantos foram de raciocínio, estima pelo tamanho do texto,
 * para o raciocínio nunca ser contado como parte da receita.
 */
function contarTokensResposta(usage: Usage, texto: string): Pick<UsoIA, "tokensResposta" | "contagem"> {
  const d = usage?.completion_tokens_details;
  if (d?.text_tokens != null) return { tokensResposta: d.text_tokens, contagem: "api" };
  if (usage?.completion_tokens != null && d?.reasoning_tokens != null)
    return { tokensResposta: usage.completion_tokens - d.reasoning_tokens, contagem: "api" };
  return { tokensResposta: Math.ceil(texto.length / 4), contagem: "estimativa" };
}

/**
 * Pede JSON ao modelo e devolve o objeto e o texto bruto (para auditoria).
 * Com `maxTokens`, a resposta é cortada nesse limite e uma resposta truncada é recusada.
 * Falhas lançam ErroIA com o texto bruto recebido, para que a auditoria o possa registar.
 */
export async function pedirJson(
  sistema: string,
  conteudo: string | Parte[],
  opcoes: { maxTokens?: number } = {},
): Promise<{ json: unknown; bruto: string; uso: UsoIA | null }> {
  let texto: string | null = null;
  let uso: UsoIA | null = null;
  try {
    const r = await generateChatCompletion({
      model: MODELO,
      messages: [
        { role: "system", content: sistema },
        { role: "user", content: conteudo },
      ],
      response_format: { type: "json_object" },
      // O Gemini conta o raciocínio interno no max_tokens, mesmo com esforço "minimal".
      // Damos-lhe margem para isso e aplicamos o limite só ao texto da receita (abaixo).
      ...(opcoes.maxTokens
        ? { max_tokens: opcoes.maxTokens + MARGEM_RACIOCINIO, reasoning_effort: "minimal" as const }
        : {}),
    });
    const escolha = r.choices?.[0];
    const bruto = escolha?.message?.content ?? "";
    texto = typeof bruto === "string" ? bruto : JSON.stringify(bruto);
    if (opcoes.maxTokens) {
      const usage = (r as { usage?: Usage }).usage;
      uso = { finishReason: escolha?.finish_reason ?? null, ...contarTokensResposta(usage, texto), usage: usage ?? null };
      console.info("IA uso", uso);
      if (escolha?.finish_reason === "length" || uso.tokensResposta > opcoes.maxTokens)
        throw new ErroIA(`A IA excedeu o limite de ${opcoes.maxTokens} tokens. Tente novamente.`, texto, uso);
    }
    const limpo = texto.replace(/^```(?:json)?\s*|\s*```$/g, "");
    return { json: JSON.parse(limpo), bruto: texto, uso };
  } catch (e) {
    if (e instanceof ErroIA) throw e;
    throw new ErroIA(mensagemErro(e), texto, uso);
  }
}

export function mensagemErro(e: unknown): string {
  if (e instanceof RateLimitError) return "A IA está com muitos pedidos. Tente novamente daqui a um minuto.";
  if (e instanceof PaymentRequiredError) return "A utilização gratuita de IA deste mês terminou.";
  if (e instanceof GatewayError) { console.error("IA", e.code, e.ids); return "A IA não conseguiu responder. Tente novamente."; }
  if (e instanceof SyntaxError) return "A IA devolveu uma resposta inválida. Tente novamente.";
  console.error(e);
  return e instanceof Error ? e.message : "Erro inesperado na IA.";
}
