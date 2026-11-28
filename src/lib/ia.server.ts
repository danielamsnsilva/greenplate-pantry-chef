import { generateChatCompletion, GatewayError, RateLimitError, PaymentRequiredError } from "@lovable.dev/ai-gateway";

export const MODELO = "google/gemini-3.8-flash" as const;

type Parte = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };

/** Pede JSON ao modelo e devolve o objeto e o texto bruto (para auditoria). */
export async function pedirJson(sistema: string, conteudo: string | Parte[]): Promise<{ json: unknown; bruto: string }> {
  try {
    const r = await generateChatCompletion({
      model: MODELO,
      messages: [
        { role: "system", content: sistema },
        { role: "user", content: conteudo },
      ],
      response_format: { type: "json_object" },
    });
    const bruto = r.choices?.[0]?.message?.content ?? "";
    const texto = typeof bruto === "string" ? bruto : JSON.stringify(bruto);
    const limpo = texto.replace(/^```(?:json)?\s*|\s*```$/g, "");
    return { json: JSON.parse(limpo), bruto: texto };
  } catch (e) {
    throw new Error(mensagemErro(e));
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
