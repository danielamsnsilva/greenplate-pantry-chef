import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { validarPedido } from "@/greenchef/regras";
import { INITIAL_RECIPE } from "@/greenchef/data/mockData";
import type { PlantData, RecipeData } from "@/greenchef/types";
import type { Json } from "@/integrations/supabase/types";
const asJson = (v: unknown) => JSON.parse(JSON.stringify(v)) as Json;

type PlantaRow = {
  id: string; codigo: string; nome_comum: string; nome_cientifico: string; nivel_confianca: number;
  estado_seguranca: string; regra_termica_obrigatoria: string | null; selo_toxicidade: string;
  aviso_critico: string | null; requisito_preparacao: string | null; caracteristicas_botanicas: string[]; imagem_url: string;
};

function paraPlantData(r: PlantaRow): PlantData & { dbId: string } {
  const toxica = r.estado_seguranca === "TOXICA";
  return {
    dbId: r.id,
    id: r.codigo as PlantData["id"],
    name: r.nome_comum,
    scientificName: r.nome_cientifico,
    isToxic: toxica,
    toxicityBadge: r.selo_toxicidade,
    dangerLevel: toxica ? "CRITICAL_LETHAL" : "SAFE_EDIBLE_THERMAL",
    ...(r.regra_termica_obrigatoria ? { thermalWarning: r.regra_termica_obrigatoria } : {}),
    ...(r.aviso_critico ? { criticalNotice: r.aviso_critico } : {}),
    ...(r.requisito_preparacao ? { safePreparationRequirement: r.requisito_preparacao } : {}),
    botanicalFeatures: r.caracteristicas_botanicas,
    imageUrl: r.imagem_url,
    confidenceScore: r.nivel_confianca,
  };
}

export const listarPlantas = createServerFn({ method: "GET" }).handler(async () => {
  const { createClient } = await import("@supabase/supabase-js");
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  const sb = createClient(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
  const { data, error } = await sb.from("plantas").select("*");
  if (error) throw new Error("Não foi possível carregar as plantas.");
  return (data as PlantaRow[]).map(paraPlantData);
});

const dificuldadeTexto = { FACIL: "Fácil", MEDIA: "Média", DIFICIL: "Difícil" } as const;

export type ReceitaGuardada = RecipeData & { id: string; favorita: boolean; criadaEm: string; avisoTermico: string | null };

function paraReceita(r: {
  id: string; titulo: string; subtitulo: string; tempo_preparacao_min: number; dificuldade: keyof typeof dificuldadeTexto;
  ingredientes_formatados: unknown; passos_confeccao: unknown; guardada_favoritos: boolean; imagem_url: string;
  created_at: string; aviso_termico_destacado: string | null;
}): ReceitaGuardada {
  return {
    id: r.id,
    title: r.titulo,
    subtitle: r.subtitulo,
    cookingTime: `${r.tempo_preparacao_min} min`,
    difficulty: dificuldadeTexto[r.dificuldade],
    servings: "2 porções",
    imageUrl: r.imagem_url,
    ingredients: r.ingredientes_formatados as RecipeData["ingredients"],
    steps: r.passos_confeccao as RecipeData["steps"],
    favorita: r.guardada_favoritos,
    criadaEm: r.created_at,
    avisoTermico: r.aviso_termico_destacado,
  };
}

export const submeterPedido = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      plantaCodigo: z.string().min(1).max(64),
      ingredientes: z.array(z.string().trim().min(1).max(80)).max(30),
      responsabilidadeConfirmada: z.boolean(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: planta, error: pe } = await supabase.from("plantas").select("*").eq("codigo", data.plantaCodigo).single();
    if (pe || !planta) throw new Error("Planta não encontrada.");
    const v = validarPedido({ estadoSeguranca: planta.estado_seguranca, responsabilidadeConfirmada: data.responsabilidadeConfirmada });
    if (!v.valido) throw new Error(v.motivo);

    const { data: pedido, error: e1 } = await supabase.from("pedidos_receita").insert({
      utilizador_id: userId, planta_id: planta.id, lista_ingredientes: data.ingredientes,
      responsabilidade_confirmada: true,
    }).select("id").single();
    if (e1 || !pedido) throw new Error("Não foi possível guardar o pedido.");

    // gerarReceita: modelo de exemplo (sem IA por agora)
    const base = INITIAL_RECIPE;
    const ingredientes = [
      ...base.ingredients,
      ...data.ingredientes
        .filter((i) => !["ovos", "batatas", "azeite"].includes(i.toLowerCase()))
        .map((name, idx) => ({ id: `custom-${idx}`, name, amount: "A gosto", isWild: false })),
    ];
    const prompt = `Gerar receita com ${planta.nome_comum} (${planta.estado_seguranca}) e: ${data.ingredientes.join(", ")}. Regra térmica: ${planta.regra_termica_obrigatoria ?? "n/a"}`;
    const resposta = { modelo: "mock", titulo: base.title, ingredientes, passos: base.steps };

    const { data: receita, error: e2 } = await supabase.from("receitas").insert({
      utilizador_id: userId, pedido_id: pedido.id, titulo: base.title, subtitulo: base.subtitle,
      tempo_preparacao_min: 20, dificuldade: "FACIL", ingredientes_formatados: asJson(ingredientes),
      passos_confeccao: asJson(base.steps), aviso_termico_destacado: planta.regra_termica_obrigatoria,
      is_infusao_base: false, imagem_url: base.imageUrl,
    }).select("*").single();
    if (e2 || !receita) throw new Error("Não foi possível guardar a receita.");

    const { error: e3 } = await supabase.from("registos_auditoria").insert({
      pedido_id: pedido.id, prompt_enviado: prompt, resposta_bruta_llm: asJson(resposta),
    });
    if (e3) console.error("auditoria", e3);

    return paraReceita(receita);
  });

export const alternarFavorita = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), favorita: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("receitas").update({ guardada_favoritos: data.favorita }).eq("id", data.id);
    if (error) throw new Error("Não foi possível atualizar a favorita.");
    return { ok: true };
  });

export const consultarHistorico = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("receitas").select("*").order("created_at", { ascending: false });
    if (error) throw new Error("Não foi possível carregar o histórico.");
    return data.map(paraReceita);
  });
