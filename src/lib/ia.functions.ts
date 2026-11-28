import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizarEstado, normalizarConfianca, garantirAvisoTermico } from "@/greenchef/regras";
import { pedirJson } from "./ia.server";
import { paraPlantData, paraReceita, type PlantaRow } from "./greenchef.functions";
import type { Json } from "@/integrations/supabase/types";

const SISTEMA_ID = `És um botânico especialista em plantas silvestres comestíveis e tóxicas da Península Ibérica.
Analisa a foto e responde APENAS com JSON:
{"nomeComum":string,"nomeCientifico":string,"confianca":number (percentagem 0-100),"variasPlantas":boolean,
"estadoSeguranca":"SEGURA"|"SEGURA_COM_RESTRICOES"|"TOXICA"|"DESCONHECIDA",
"regraTermica":string|null,"requisitoPreparacao":string|null,"avisoCritico":string,"selo":string,
"caracteristicas":[string] (3-5 características visíveis na foto),
"caixas":[{"nome":string,"caixa":[ymin,xmin,ymax,xmax]}] (uma caixa delimitadora por planta visível, coordenadas inteiras 0-1000 relativas à imagem)}
variasPlantas=true só se houver duas ou mais plantas silvestres candidatas distintas em destaque; ignora relva, folhagem de fundo e várias folhas/flores da mesma planta. Inclui caixas só para essas plantas candidatas.
Sê conservador: em dúvida entre espécie comestível e sósia tóxica, usa DESCONHECIDA. Português de Portugal.`;

export const identificarPlanta = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      imagem: z.string().max(7_000_000).regex(/^data:image\/(jpeg|png|webp);base64,/, "Formato de imagem não suportado."),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { json } = await pedirJson(SISTEMA_ID, [
      { type: "text", text: "Identifica a planta nesta imagem." },
      { type: "image_url", image_url: { url: data.imagem } },
    ]);
    const r = z.object({
      nomeComum: z.string().max(120).catch("Planta desconhecida"),
      nomeCientifico: z.string().max(160).catch(""),
      confianca: z.coerce.number().min(0).max(100).catch(0),
      variasPlantas: z.boolean().catch(false),
      estadoSeguranca: z.string().catch("DESCONHECIDA"),
      regraTermica: z.string().max(400).nullable().catch(null),
      requisitoPreparacao: z.string().max(600).nullable().catch(null),
      avisoCritico: z.string().max(800).catch(""),
      selo: z.string().max(80).catch(""),
      caracteristicas: z.array(z.string().max(200)).max(8).catch([]),
      caixas: z.array(z.unknown()).max(6).catch([]),
    }).parse(json);
    const esquemaCaixa = z.object({ nome: z.string().max(120).catch(""), caixa: z.tuple([z.coerce.number().min(0).max(1000), z.coerce.number().min(0).max(1000), z.coerce.number().min(0).max(1000), z.coerce.number().min(0).max(1000)]) });
    const caixas = r.caixas
      .flatMap((c) => { const p = esquemaCaixa.safeParse(c); return p.success ? [p.data] : []; })
      .map((c) => ({ nome: c.nome, y0: c.caixa[0] / 10, x0: c.caixa[1] / 10, y1: c.caixa[2] / 10, x1: c.caixa[3] / 10 }))
      .filter((c) => c.y1 > c.y0 && c.x1 > c.x0);
    const variasPlantas = r.variasPlantas || caixas.length > 1;

    r.confianca = Math.round(normalizarConfianca(r.confianca) * 10) / 10;
    const estado = normalizarEstado(r.estadoSeguranca, r.confianca, variasPlantas);
    if (estado === "DESCONHECIDA") {
      return {
        reconhecida: false as const,
        motivo: variasPlantas ? "Há mais de uma planta na imagem. Centre apenas uma." : r.confianca < 98 ? `Confiança de ${r.confianca}% (mínimo 98%). Tire outra foto com melhor luz e enquadramento.` : "Não foi possível identificar a planta com segurança. Tire outra foto com melhor luz.",
        palpite: r.nomeComum, confianca: r.confianca, caixas,
      };
    }

    const { supabase, userId } = context;
    if (r.nomeCientifico) {
      const { data: existente } = await supabase.from("plantas").select("*").ilike("nome_cientifico", r.nomeCientifico).maybeSingle();
      if (existente) return { reconhecida: true as const, caixas, planta: { ...paraPlantData(existente as PlantaRow), confidenceScore: r.confianca } };
    }
    const codigo = `IA_${(r.nomeCientifico || r.nomeComum).toUpperCase().replace(/[^A-Z0-9]+/g, "_").slice(0, 40)}_${crypto.randomUUID().slice(0, 6)}`;
    const selo = r.selo || (estado === "TOXICA" ? "TÓXICA · NÃO CONSUMIR" : r.regraTermica ? "COMESTÍVEL · REGRA TÉRMICA OBRIGATÓRIA" : "COMESTÍVEL");
    const { data: nova, error } = await supabase.from("plantas").insert({
      codigo, nome_comum: r.nomeComum, nome_cientifico: r.nomeCientifico || r.nomeComum, nivel_confianca: r.confianca,
      estado_seguranca: estado, regra_termica_obrigatoria: estado === "TOXICA" ? null : r.regraTermica,
      selo_toxicidade: selo, aviso_critico: r.avisoCritico || null, requisito_preparacao: r.requisitoPreparacao,
      caracteristicas_botanicas: r.caracteristicas, imagem_url: "", criada_por: userId,
    }).select("*").single();
    if (error || !nova) throw new Error("Não foi possível guardar a planta identificada.");
    return { reconhecida: true as const, caixas, planta: paraPlantData(nova as PlantaRow) };
  });

const SISTEMA_CHEF = `És o Chef Botânico do GreenChef e conversas com o utilizador sobre a receita atual, em português de Portugal, de forma breve e simpática.
Podes sugerir substituições, ajustar porções e esclarecer dúvidas. Se alterares a receita, devolve-a completa.
SEGURANÇA (inegociável): nunca autorizes saltar ou encurtar a regra térmica da planta, nem consumo cru, nem usar plantas tóxicas; nesses casos recusa e marca alertaSeguranca=true.
Responde APENAS com JSON: {"resposta":string,"alertaSeguranca":boolean,"receitaAtualizada":null|{"titulo":string,"ingredientes":[{"name":string,"amount":string,"isWild":boolean,"isSubstituted"?:boolean}],"passos":[{"instruction":string,"detail"?:string}]}}`;

export const conversarChef = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      receitaId: z.string().uuid(),
      mensagens: z.array(z.object({ autor: z.enum(["user", "chef"]), texto: z.string().min(1).max(2000) })).min(1).max(30),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: receita, error } = await supabase.from("receitas").select("*").eq("id", data.receitaId).single();
    if (error || !receita) throw new Error("Receita não encontrada.");
    const atual = paraReceita(receita);
    const conversa = data.mensagens.map((m) => `${m.autor === "user" ? "Utilizador" : "Chef"}: ${m.texto}`).join("\n");
    const prompt = `Regra térmica da planta: ${receita.aviso_termico_destacado ?? "nenhuma"}
Receita atual: ${JSON.stringify({ titulo: atual.title, ingredientes: atual.ingredients, passos: atual.steps })}
Conversa:
${conversa}`;
    const { json } = await pedirJson(SISTEMA_CHEF, prompt);
    const r = z.object({
      resposta: z.string().min(1).max(3000),
      alertaSeguranca: z.boolean().catch(false),
      receitaAtualizada: z.object({
        titulo: z.string().max(160),
        ingredientes: z.array(z.object({ name: z.string().max(120), amount: z.string().max(120).catch("A gosto"), isWild: z.boolean().catch(false), isSubstituted: z.boolean().optional() })).min(1).max(40),
        passos: z.array(z.object({ instruction: z.string().max(800), detail: z.string().max(800).optional() })).min(1).max(30),
      }).nullable().catch(null),
    }).parse(json);

    let nova = null;
    if (r.receitaAtualizada) {
      const ingredientes = r.receitaAtualizada.ingredientes.map((i, idx) => ({ id: String(idx + 1), ...i }));
      const passos = garantirAvisoTermico(
        r.receitaAtualizada.passos.map((p, i) => ({ number: i + 1, instruction: p.instruction, isCriticalSafety: false, ...(p.detail ? { detail: p.detail } : {}) })),
        receita.aviso_termico_destacado,
      );
      const { data: upd, error: ue } = await supabase.from("receitas").update({
        titulo: r.receitaAtualizada.titulo,
        ingredientes_formatados: JSON.parse(JSON.stringify(ingredientes)) as Json,
        passos_confeccao: JSON.parse(JSON.stringify(passos)) as Json,
      }).eq("id", data.receitaId).select("*").single();
      if (!ue && upd) nova = paraReceita(upd);
    }
    return { resposta: r.resposta, alertaSeguranca: r.alertaSeguranca, receita: nova };
  });
