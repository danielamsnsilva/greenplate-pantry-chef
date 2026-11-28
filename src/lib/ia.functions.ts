import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizarEstado, normalizarConfianca, garantirAvisoTermico } from "@/greenchef/regras";
import { agregarGenerosSeguros, combinarIdentificacao, type VerificacaoGemini } from "@/greenchef/confianca";
import { pedirJson } from "./ia.server";
import { identificarComPlantNet } from "./plantnet.server";
import { elevarConfiancaCatalogo } from "./plantas.server";
import { ORGAOS } from "./plantnet";
import { paraPlantData, paraReceita, type PlantaRow } from "./greenchef.functions";
import type { Json } from "@/integrations/supabase/types";

const SISTEMA_ID = `És um botânico especialista em plantas silvestres comestíveis e tóxicas da Península Ibérica.
Analisa as fotos e responde APENAS com JSON:
{"nomeComum":string,"nomeCientifico":string,"confianca":number (percentagem 0-100),"variasPlantas":boolean,
"estadoSeguranca":"SEGURA"|"SEGURA_COM_RESTRICOES"|"TOXICA"|"DESCONHECIDA",
"regraTermica":string|null,"requisitoPreparacao":string|null,"avisoCritico":string,"selo":string,
"caracteristicas":[string] (3-5 características visíveis nas fotos),
"caixas":[{"nome":string,"caixa":[ymin,xmin,ymax,xmax]}] (uma caixa delimitadora por planta visível na PRIMEIRA foto, coordenadas inteiras 0-1000 relativas a essa imagem)}
Se houver várias fotos, mostram a mesma planta (órgãos diferentes: folha, flor, fruto, caule); a primeira é a fotografia principal.
variasPlantas=true só se houver duas ou mais plantas silvestres candidatas distintas em destaque na primeira foto; ignora relva, folhagem de fundo e várias folhas/flores da mesma planta. Inclui caixas só para essas plantas candidatas.
nomeCientifico deve ser o binómio (género e epíteto). Se não tiveres a certeza da espécie, usa nomeCientifico "" e uma confiança baixa.
Sê conservador: em dúvida entre espécie comestível e sósia tóxica, usa DESCONHECIDA. Português de Portugal.`;

const SISTEMA_SEGURANCA = `És um botânico especialista em plantas silvestres comestíveis e tóxicas da Península Ibérica.
A Pl@ntNet já identificou a espécie e forneceu o nome científico. Não recebes nem analisas qualquer fotografia e não deves alegar observar características nela.
Responde APENAS com JSON:
{"nomeComum":string,"estadoSeguranca":"SEGURA"|"SEGURA_COM_RESTRICOES"|"TOXICA"|"DESCONHECIDA",
"regraTermica":string|null,"requisitoPreparacao":string|null,"avisoCritico":string,"selo":string,
"caracteristicas":[string] (3-5 características botânicas distintivas de referência da espécie)}
Sê conservador: se não conseguires determinar a segurança da espécie, ou houver dúvida relevante com sósias tóxicas, usa DESCONHECIDA.
Nunca declares uma espécie segura apenas por ter um nome comum alimentar. Português de Portugal.`;

const esquemaSeguranca = {
  estadoSeguranca: z.string().catch("DESCONHECIDA"),
  regraTermica: z.string().max(400).nullable().catch(null),
  requisitoPreparacao: z.string().max(600).nullable().catch(null),
  avisoCritico: z.string().max(800).catch(""),
  selo: z.string().max(80).catch(""),
  caracteristicas: z.array(z.string().max(200)).max(8).catch([]),
};
type Seguranca = { [K in keyof typeof esquemaSeguranca]: z.infer<(typeof esquemaSeguranca)[K]> };

const esquemaGemini = z.object({
  nomeComum: z.string().max(120).catch("Planta desconhecida"),
  nomeCientifico: z.string().max(160).catch(""),
  confianca: z.coerce.number().min(0).max(100).catch(0),
  variasPlantas: z.boolean().catch(false),
  caixas: z.array(z.unknown()).max(6).catch([]),
  ...esquemaSeguranca,
});

const esquemaCaixa = z.object({ nome: z.string().max(120).catch(""), caixa: z.tuple([z.coerce.number().min(0).max(1000), z.coerce.number().min(0).max(1000), z.coerce.number().min(0).max(1000), z.coerce.number().min(0).max(1000)]) });

/** Verificação independente do Gemini (não recebe a resposta da Pl@ntNet). Devolve null se falhar. */
async function verificarComGemini(imagens: { imagem: string }[]) {
  try {
    const { json } = await pedirJson(SISTEMA_ID, [
      { type: "text", text: imagens.length > 1 ? `Identifica a planta nestas ${imagens.length} imagens da mesma planta.` : "Identifica a planta nesta imagem." },
      ...imagens.map((i) => ({ type: "image_url" as const, image_url: { url: i.imagem } })),
    ]);
    const r = esquemaGemini.parse(json);
    const caixas = r.caixas
      .flatMap((c) => { const p = esquemaCaixa.safeParse(c); return p.success ? [p.data] : []; })
      .map((c) => ({ nome: c.nome, y0: c.caixa[0] / 10, x0: c.caixa[1] / 10, y1: c.caixa[2] / 10, x1: c.caixa[3] / 10 }))
      .filter((c) => c.y1 > c.y0 && c.x1 > c.x0);
    return { ...r, confianca: Math.round(normalizarConfianca(r.confianca) * 10) / 10, variasPlantas: r.variasPlantas || caixas.length > 1, caixas };
  } catch (e) {
    console.error("Verificação Gemini falhou", e);
    return null;
  }
}

export const identificarPlanta = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      imagens: z.array(z.object({
        imagem: z.string().max(7_000_000).regex(/^data:image\/(jpeg|png);base64,/, "Use uma fotografia JPEG ou PNG."),
        orgao: z.enum(ORGAOS),
      })).min(1).max(3),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const apiKey = process.env["PLANTNET_API_KEY"];
    if (!apiKey) throw new Error("A identificação pela Pl@ntNet ainda não está configurada (falta PLANTNET_API_KEY).");

    const [candidatos, gemini] = await Promise.all([
      identificarComPlantNet(data.imagens, apiKey),
      verificarComGemini(data.imagens),
    ]);
    const verificacao: VerificacaoGemini | null = gemini
      ? { nomeComum: gemini.nomeComum, nomeCientifico: gemini.nomeCientifico, confianca: gemini.confianca, variasPlantas: gemini.variasPlantas }
      : null;
    const decisao = combinarIdentificacao(candidatos, verificacao);
    const melhor = agregarGenerosSeguros(candidatos)[0];
    const fontes = {
      plantnet: melhor
        ? {
            nome: melhor.agregadoGenero ? `género ${melhor.nomeCientifico.split(" ")[0]}` : melhor.nomeCientifico,
            confianca: Math.round(melhor.confianca * 10) / 10,
          }
        : null,
      gemini: gemini ? { nome: gemini.nomeCientifico || gemini.nomeComum, confianca: gemini.confianca } : null,
    };
    const caixas = gemini?.caixas ?? [];

    if (!decisao.aceite) {
      return { reconhecida: false as const, motivo: decisao.motivo ?? "Não foi possível identificar a planta com segurança.", palpite: decisao.nomeComum, confianca: decisao.confianca, caixas, fontes };
    }

    const { supabase, userId } = context;
    const { nomeCientifico, confianca } = decisao;
    const { data: existente, error: erroCatalogo } = await supabase.from("plantas").select("*").ilike("nome_cientifico", nomeCientifico).maybeSingle();
    if (erroCatalogo) throw new Error("Não foi possível consultar o catálogo botânico.");
    if (existente) {
      // Uma fotografia melhor desta espécie eleva a confiança guardada no catálogo (nunca a baixa).
      if (confianca > Number(existente.nivel_confianca)) await elevarConfiancaCatalogo(existente.id, confianca);
      return { reconhecida: true as const, caixas, fontes, planta: { ...paraPlantData(existente as PlantaRow), confidenceScore: confianca } };
    }

    // Avisos de segurança: do Gemini se identificou a mesma espécie; caso contrário, pedido textual só com o nome da Pl@ntNet.
    let nomeComum = decisao.nomeComum;
    let seg: Seguranca;
    if (decisao.geminiConcorda && gemini) {
      seg = gemini;
    } else {
      const { json } = await pedirJson(SISTEMA_SEGURANCA, JSON.stringify({ nomeComum, nomeCientifico }));
      const r = z.object({ nomeComum: z.string().trim().min(1).max(120).catch(nomeComum), ...esquemaSeguranca }).parse(json);
      nomeComum = r.nomeComum;
      seg = r;
    }

    const estado = normalizarEstado(seg.estadoSeguranca, confianca);
    if (estado === "DESCONHECIDA") {
      return {
        reconhecida: false as const,
        motivo: `Identificada como ${nomeComum} com ${confianca}% de confiança, mas não foi possível confirmar os avisos de segurança. A planta permanece bloqueada.`,
        palpite: nomeComum, confianca, caixas, fontes,
      };
    }

    const codigo = `PN_${nomeCientifico.toUpperCase().replace(/[^A-Z0-9]+/g, "_").slice(0, 40)}_${crypto.randomUUID().slice(0, 6)}`;
    const selo = seg.selo || (estado === "TOXICA" ? "TÓXICA · NÃO CONSUMIR" : seg.regraTermica ? "COMESTÍVEL · REGRA TÉRMICA OBRIGATÓRIA" : "COMESTÍVEL");
    const { data: nova, error } = await supabase.from("plantas").insert({
      codigo, nome_comum: nomeComum, nome_cientifico: nomeCientifico, nivel_confianca: confianca,
      estado_seguranca: estado, regra_termica_obrigatoria: estado === "TOXICA" ? null : seg.regraTermica,
      selo_toxicidade: selo, aviso_critico: seg.avisoCritico || null, requisito_preparacao: seg.requisitoPreparacao,
      caracteristicas_botanicas: seg.caracteristicas, imagem_url: "", criada_por: userId,
    }).select("*").single();
    if (error || !nova) throw new Error("Não foi possível guardar a planta identificada.");
    return { reconhecida: true as const, caixas, fontes, planta: paraPlantData(nova as PlantaRow) };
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
