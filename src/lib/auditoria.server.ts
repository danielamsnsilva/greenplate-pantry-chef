import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";
import type { OrigemBloqueio } from "@/greenchef/regras";

export type OrigemPrompt = Database["public"]["Enums"]["origem_prompt"];

const paraJson = (v: Record<string, unknown>) => JSON.parse(JSON.stringify(v)) as NonNullable<Json>;

/**
 * Regista uma chamada à IA em registos_auditoria (DC-06), com sucesso ou falha.
 * RECIPE: exatamente um por pedido (índice único parcial). CHAT: um por mensagem do chat, ligado ao pedido da receita.
 * Se o registo falhar, lança erro: o chamador não deve devolver o resultado da IA sem auditoria.
 */
export async function registarAuditoria(
  supabase: SupabaseClient<Database>,
  r: { utilizadorId: string; pedidoId: string; origem: "RECIPE" | "CHAT"; prompt: string; resposta: Record<string, unknown> },
): Promise<void> {
  const { error } = await supabase.from("registos_auditoria").insert({
    utilizador_id: r.utilizadorId,
    pedido_id: r.pedidoId,
    origem_prompt: r.origem,
    prompt_enviado: r.prompt,
    resposta_bruta_llm: paraJson(r.resposta),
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

/** Texto guardado em prompt_enviado quando o pedido é rejeitado antes de chegar à IA. */
export const SEM_CHAMADA_IA = "(pedido rejeitado antes da chamada à IA)";

/**
 * Regista um bloqueio de segurança (planta tóxica ou desconhecida) ou um input rejeitado antes da IA
 * (RF06 / RNF-PROD-04), sem pedido associado. Não guarda imagens (RNF-EXT-01).
 * Nunca lança: o aviso de planta tóxica ou desconhecida tem de chegar ao utilizador mesmo que a auditoria falhe.
 */
export async function registarBloqueio(
  supabase: SupabaseClient<Database>,
  r: { utilizadorId: string; origem: OrigemBloqueio; prompt?: string; detalhe: Record<string, unknown> },
): Promise<void> {
  const { error } = await supabase.from("registos_auditoria").insert({
    utilizador_id: r.utilizadorId,
    pedido_id: null,
    origem_prompt: r.origem,
    prompt_enviado: r.prompt ?? SEM_CHAMADA_IA,
    resposta_bruta_llm: paraJson(r.detalhe),
  });
  if (error) console.error("auditoria de bloqueio", r.origem, error);
}
