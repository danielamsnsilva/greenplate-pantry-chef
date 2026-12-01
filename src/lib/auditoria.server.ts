import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";

export type OrigemPrompt = Database["public"]["Enums"]["origem_prompt"];

/**
 * Regista uma chamada à IA em registos_auditoria (DC-06), com sucesso ou falha.
 * RECIPE: exatamente um por pedido (índice único parcial). CHAT: um por mensagem do chat, ligado ao pedido da receita.
 * Se o registo falhar, lança erro: o chamador não deve devolver o resultado da IA sem auditoria.
 */
export async function registarAuditoria(
  supabase: SupabaseClient<Database>,
  r: { pedidoId: string; origem: OrigemPrompt; prompt: string; resposta: Record<string, unknown> },
): Promise<void> {
  const { error } = await supabase.from("registos_auditoria").insert({
    pedido_id: r.pedidoId,
    origem_prompt: r.origem,
    prompt_enviado: r.prompt,
    resposta_bruta_llm: JSON.parse(JSON.stringify(r.resposta)) as NonNullable<Json>,
  });
  if (error) {
    console.error("auditoria", r.origem, error);
    throw new Error(
      r.origem === "RECIPE"
        ? "Não foi possível registar a auditoria do pedido, por isso a receita não foi gerada. Tente novamente."
        : "Não foi possível registar a auditoria da conversa. Tente novamente.",
    );
  }
}
