/**
 * Eleva o nivel_confianca de uma planta do catálogo quando uma nova identificação (≥98%,
 * já validada no servidor) a confirma com mais confiança.
 *
 * Os utilizadores não têm permissão de UPDATE em `plantas` (RLS), por isso usa o cliente
 * de serviço, apenas para esta coluna e só se o valor guardado for menor (condição na própria
 * query, para não baixar o valor se dois pedidos chegarem ao mesmo tempo).
 * É uma melhoria opcional: se falhar (ex.: sem SUPABASE_SERVICE_ROLE_KEY em desenvolvimento),
 * regista o erro e a identificação continua normalmente.
 */
export async function elevarConfiancaCatalogo(plantaId: string, confianca: number): Promise<void> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("plantas")
      .update({ nivel_confianca: confianca })
      .eq("id", plantaId)
      .lt("nivel_confianca", confianca);
    if (error) console.error("Não foi possível atualizar a confiança da planta", error.message);
  } catch (e) {
    console.error(
      "Atualização da confiança do catálogo ignorada:",
      e instanceof Error ? e.message : e,
    );
  }
}
