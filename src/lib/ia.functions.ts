import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizarEstado, garantirAvisoTermico } from "@/greenchef/regras";
import { pedirJson } from "./ia.server";
import { identificarComPlantNet } from "./plantnet.server";
import { paraPlantData, paraReceita, type PlantaRow } from "./greenchef.functions";
import type { Json } from "@/integrations/supabase/types";

const SISTEMA_SEGURANCA = `És um botânico especialista em plantas silvestres comestíveis e tóxicas da Península Ibérica.
A Pl@ntNet já identificou a espécie e forneceu o nome científico. Não recebes nem analisas qualquer fotografia e não deves alegar observar características nela.
Responde APENAS com JSON:
{"nomeComum":string,"estadoSeguranca":"SEGURA"|"SEGURA_COM_RESTRICOES"|"TOXICA"|"DESCONHECIDA",
"regraTermica":string|null,"requisitoPreparacao":string|null,"avisoCritico":string,"selo":string,
"caracteristicas":[string] (3-5 características botânicas distintivas de referência da espécie)}
Sê conservador: se não conseguires determinar a segurança da espécie, ou houver dúvida relevante com sósias tóxicas, usa DESCONHECIDA.
Nunca declares uma espécie segura apenas por ter um nome comum alimentar. Português de Portugal.`;

const caixaFotografiaInteira = (nome: string) => [{ nome, y0: 0, x0: 0, y1: 100, x1: 100 }];

export const identificarPlanta = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      imagem: z.string().max(7_000_000).regex(/^data:image\/(jpeg|png);base64,/, "Use uma fotografia JPEG ou PNG."),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const apiKey = process.env["PLANTNET_API_KEY"];
    if (!apiKey) throw new Error("A identificação pela Pl@ntNet ainda não está configurada.");

    const identificacao = await identificarComPlantNet(data.imagem, apiKey);
    if (!identificacao) {
      return {
        reconhecida: false as const,
        motivo: "A Pl@ntNet não reconheceu uma espécie nesta fotografia. Centre apenas uma planta e tente outra foto com melhor luz.",
        palpite: "Planta desconhecida", confianca: 0, caixas: caixaFotografiaInteira("Área analisada"),
      };
    }

    const { nomeComum, nomeCientifico, confianca } = identificacao;
    const caixas = caixaFotografiaInteira(nomeComum);
    if (confianca < 98) {
      return {
        reconhecida: false as const,
        motivo: `A Pl@ntNet indicou ${nomeComum} com ${confianca}% de confiança (mínimo 98%). Ajuste a seleção ou tire outra foto com melhor luz e enquadramento.`,
        palpite: nomeComum, confianca, caixas,
      };
    }

    const { supabase, userId } = context;
    const { data: existente, error: erroCatalogo } = await supabase.from("plantas").select("*").ilike("nome_cientifico", nomeCientifico).maybeSingle();
    if (erroCatalogo) throw new Error("Não foi possível consultar o catálogo botânico.");
    if (existente) return { reconhecida: true as const, caixas, planta: { ...paraPlantData(existente as PlantaRow), confidenceScore: confianca } };

    const { json } = await pedirJson(SISTEMA_SEGURANCA, JSON.stringify({ nomeComum, nomeCientifico }));
    const r = z.object({
      nomeComum: z.string().trim().min(1).max(120).catch(nomeComum),
      estadoSeguranca: z.string().catch("DESCONHECIDA"),
      regraTermica: z.string().max(400).nullable().catch(null),
      requisitoPreparacao: z.string().max(600).nullable().catch(null),
      avisoCritico: z.string().max(800).catch(""),
      selo: z.string().max(80).catch(""),
      caracteristicas: z.array(z.string().max(200)).max(8).catch([]),
    }).parse(json);
    const estado = normalizarEstado(r.estadoSeguranca, confianca);
    if (estado === "DESCONHECIDA") {
      return {
        reconhecida: false as const,
        motivo: `A Pl@ntNet indicou ${nomeComum} com ${confianca}% de confiança, mas não foi possível confirmar os avisos de segurança. A planta permanece bloqueada.`,
        palpite: nomeComum, confianca, caixas,
      };
    }

    const codigo = `PN_${nomeCientifico.toUpperCase().replace(/[^A-Z0-9]+/g, "_").slice(0, 40)}_${crypto.randomUUID().slice(0, 6)}`;
    const selo = r.selo || (estado === "TOXICA" ? "TÓXICA · NÃO CONSUMIR" : r.regraTermica ? "COMESTÍVEL · REGRA TÉRMICA OBRIGATÓRIA" : "COMESTÍVEL");
    const { data: nova, error } = await supabase.from("plantas").insert({
      codigo, nome_comum: r.nomeComum, nome_cientifico: nomeCientifico, nivel_confianca: confianca,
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
