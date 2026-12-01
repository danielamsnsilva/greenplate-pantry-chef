import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { validarPedido, garantirAvisoTermico } from "@/greenchef/regras";
import { pedirJson } from "./ia.server";
import { obterReferenciaReceita, escolherImagemReceita } from "@/greenchef/data/receitasPorPlanta";
import type { PlantData, RecipeData } from "@/greenchef/types";
import type { Json } from "@/integrations/supabase/types";
import { podeGerarReceita } from "@/greenchef/sessao";
import { origemDoPedido } from "./sessao.server";
const asJson = (v: object) => JSON.parse(JSON.stringify(v)) as NonNullable<Json>;

export type PlantaRow = {
  id: string; codigo: string; nome_comum: string; nome_cientifico: string; nivel_confianca: number;
  estado_seguranca: string; regra_termica_obrigatoria: string | null; selo_toxicidade: string;
  aviso_critico: string | null; requisito_preparacao: string | null; caracteristicas_botanicas: string[]; imagem_url: string;
};

export function paraPlantData(r: PlantaRow): PlantData & { dbId: string } {
  const toxica = r.estado_seguranca === "TOXICA";
  return {
    dbId: r.id,
    id: r.codigo,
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

export const listarPlantas = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("plantas").select("*");
    if (error) throw new Error("Não foi possível carregar as plantas.");
    return (data as PlantaRow[]).map(paraPlantData);
  });

const dificuldadeTexto = { FACIL: "Fácil", MEDIA: "Média", DIFICIL: "Difícil" } as const;

export type ReceitaGuardada = RecipeData & { id: string; favorita: boolean; criadaEm: string; avisoTermico: string | null };

export function paraReceita(r: {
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
      foto: z.string().max(400_000).regex(/^data:image\/jpeg;base64,/).optional(),
      quantidadePlanta: z.string().trim().min(1).max(60).optional(),
      ingredientes: z.array(z.string().trim().min(1).max(80)).max(30),
      responsabilidadeConfirmada: z.boolean(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId, claims } = context;
    const origem = origemDoPedido(userId, claims);
    if (origem.tipoSessao === "TRIAL") {
      const { count, error: ce } = await supabase.from("pedidos_receita").select("id", { count: "exact", head: true }).eq("utilizador_id", userId);
      if (ce) throw new Error("Não foi possível verificar o modo experimental.");
      const limite = podeGerarReceita("TRIAL", count ?? 0);
      if (!limite.permitido) throw new Error(limite.motivo);
    }
    const { data: planta, error: pe } = await supabase.from("plantas").select("*").eq("codigo", data.plantaCodigo).single();
    if (pe || !planta) throw new Error("Planta não encontrada.");
    const v = validarPedido({ estadoSeguranca: planta.estado_seguranca, responsabilidadeConfirmada: data.responsabilidadeConfirmada });
    if (!v.valido) throw new Error(v.motivo);

    const { data: pedido, error: e1 } = await supabase.from("pedidos_receita").insert({
      utilizador_id: userId, planta_id: planta.id, lista_ingredientes: data.ingredientes,
      responsabilidade_confirmada: true,
    }).select("id").single();
    if (e1 || !pedido) throw new Error("Não foi possível guardar o pedido.");

    const referencia = obterReferenciaReceita(planta.nome_cientifico);
    const quantidadePlanta = data.quantidadePlanta ?? referencia?.ingredientes.find(i => i.silvestre)?.quantidade ?? "quantidade disponível";
    const sistema = `És o Chef Botânico do GreenChef. Crias receitas seguras em português de Portugal com uma planta silvestre e ingredientes da despensa.
Responde APENAS com JSON: {"titulo":string,"subtitulo":string,"tempoPreparacaoMin":number,"dificuldade":"FACIL"|"MEDIA"|"DIFICIL","porcoes":string,"isInfusaoBase":boolean,
"ingredientes":[{"name":string,"amount":string,"isWild":boolean}],"passos":[{"instruction":string,"detail"?:string}]}
Regras: a planta silvestre é obrigatória e marcada isWild=true; respeita a quantidade colhida indicada para a planta silvestre no respetivo ingrediente; usa só ingredientes indicados mais básicos (sal, pimenta, água); nunca sugiras consumo cru se houver regra térmica.
Quando existir referência culinária documentada, adapta essa preparação à quantidade e despensa indicadas, mantendo a espécie e a técnica principal. Não a substituas por uma omelete genérica. As regras de segurança da planta prevalecem sobre a referência. Produz 2 porções. Sem referência, cria uma preparação específica da espécie, sem inventar fontes, tradições ou propriedades medicinais.`;
    const prompt = `Planta: ${planta.nome_comum} (${planta.nome_cientifico}). Estado: ${planta.estado_seguranca}.
Regra térmica obrigatória: ${planta.regra_termica_obrigatoria ?? "nenhuma"}.
Preparação: ${planta.requisito_preparacao ?? "-"}.
Quantidade colhida da planta: ${quantidadePlanta}.
Ingredientes disponíveis: ${data.ingredientes.join(", ") || "nenhum extra"}.
Referência culinária documentada: ${referencia ? JSON.stringify(referencia) : "Não existe no catálogo; criar receita por IA específica para esta espécie, sem atribuir uma fonte."}`;
    const { json, bruto } = await pedirJson(sistema, prompt);
    const esquema = z.object({
      titulo: z.string().min(1).max(160),
      subtitulo: z.string().max(400).default(""),
      tempoPreparacaoMin: z.coerce.number().int().min(1).max(600).catch(20),
      dificuldade: z.enum(["FACIL", "MEDIA", "DIFICIL"]).catch("FACIL"),
      isInfusaoBase: z.boolean().catch(false),
      ingredientes: z.array(z.object({ name: z.string().max(120), amount: z.string().max(120).catch("A gosto"), isWild: z.boolean().catch(false) })).min(1).max(40),
      passos: z.array(z.object({ instruction: z.string().max(800), detail: z.string().max(800).optional() })).min(1).max(30),
    });
    const parsed = esquema.safeParse(json);
    if (!parsed.success) throw new Error("A IA devolveu uma receita incompleta. Tente novamente.");
    const g = parsed.data;
    if (!g.ingredientes.some(i => i.isWild)) throw new Error("A receita não inclui a planta selecionada. Tente novamente.");
    const ingredientes = g.ingredientes.map((i, idx) => ({ id: String(idx + 1), ...i, ...(i.isWild ? { amount: quantidadePlanta } : {}) }));
    const passos = garantirAvisoTermico(
      g.passos.map((p, i) => ({ number: i + 1, instruction: p.instruction, isCriticalSafety: false, ...(p.detail ? { detail: p.detail } : {}) })),
      planta.regra_termica_obrigatoria,
    );
    const imagem = escolherImagemReceita(data.foto, planta.imagem_url);
    const resposta = { modelo: "google/gemini-3.8-flash", bruto, referencia: referencia ?? null, origem };

    const { data: receita, error: e2 } = await supabase.from("receitas").insert({
      utilizador_id: userId, pedido_id: pedido.id, titulo: g.titulo, subtitulo: g.subtitulo,
      tempo_preparacao_min: g.tempoPreparacaoMin, dificuldade: g.dificuldade, ingredientes_formatados: asJson(ingredientes),
      passos_confeccao: asJson(passos), aviso_termico_destacado: planta.regra_termica_obrigatoria,
      is_infusao_base: g.isInfusaoBase, imagem_url: imagem,
    }).select("*").single();
    if (e2 || !receita) throw new Error("Não foi possível guardar a receita.");

    const { error: e3 } = await supabase.from("registos_auditoria").insert({
      pedido_id: pedido.id, origem_prompt: "RECIPE", prompt_enviado: `${sistema}\n---\n${prompt}`, resposta_bruta_llm: asJson(resposta),
    });
    if (e3) console.error("auditoria", e3);

    return { ...paraReceita(receita), ...(referencia ? { fonte: referencia.fonte } : {}) };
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
