import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizarEstado, normalizarConfianca, garantirAvisoTermico, MAX_MENSAGEM_CHAT, verificarConformidadeReceita } from "@/greenchef/regras";
import { pedirJson, ErroIA, MODELO } from "./ia.server";
import { registarAuditoria, registarBloqueio } from "./auditoria.server";
import { elevarConfiancaCatalogo } from "./plantas.server";
import { paraPlantData, paraReceita, paraMensagem, type PlantaRow } from "./greenchef.functions";
import type { Json } from "@/integrations/supabase/types";

const SISTEMA_ID = `És um botânico especialista em plantas silvestres comestíveis e tóxicas da Península Ibérica.
Analisa as fotos e responde APENAS com JSON:
{"nomeComum":string,"nomeCientifico":string,"confianca":number (percentagem 0-100),"variasPlantas":boolean,
"estadoSeguranca":"SEGURA"|"SEGURA_COM_RESTRICOES"|"TOXICA"|"DESCONHECIDA",
"regraTermica":string|null,"requisitoPreparacao":string|null,"avisoCritico":string,"selo":string,
"caracteristicas":[string] (3-5 características visíveis nas fotos),
"caixas":[{"nome":string,"caixa":[ymin,xmin,ymax,xmax]}] (uma caixa delimitadora por planta visível na PRIMEIRA foto, coordenadas inteiras 0-1000 relativas a essa imagem)}
Se houver várias fotos, mostram a mesma planta (podem ser partes ou ângulos diferentes); a primeira é a fotografia principal. Usa todas para identificar a espécie.
variasPlantas=true só se houver duas ou mais plantas silvestres candidatas distintas em destaque na primeira foto; ignora relva, folhagem de fundo e várias folhas/flores da mesma planta. Inclui caixas só para essas plantas candidatas.
nomeCientifico deve ser o binómio (género e epíteto). Se não tiveres a certeza da espécie, usa nomeCientifico "" e uma confiança baixa.
Sê conservador: em dúvida entre espécie comestível e sósia tóxica, usa DESCONHECIDA. Português de Portugal.`;

const esquemaIdentificacao = z.object({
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
});

const esquemaCaixa = z.object({ nome: z.string().max(120).catch(""), caixa: z.tuple([z.coerce.number().min(0).max(1000), z.coerce.number().min(0).max(1000), z.coerce.number().min(0).max(1000), z.coerce.number().min(0).max(1000)]) });

export const identificarPlanta = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      imagens: z.array(z.string().max(7_000_000).regex(/^data:image\/(jpeg|png|webp);base64,/, "Formato de imagem não suportado.")).min(1).max(3),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    // A 1.ª foto é a principal; as restantes são outras fotos da mesma planta.
    const { json } = await pedirJson(SISTEMA_ID, [
      { type: "text", text: data.imagens.length > 1 ? `Identifica a planta nestas ${data.imagens.length} imagens da mesma planta.` : "Identifica a planta nesta imagem." },
      ...data.imagens.map((url) => ({ type: "image_url" as const, image_url: { url } })),
    ]);
    const r = esquemaIdentificacao.parse(json);
    const caixas = r.caixas
      .flatMap((c) => { const p = esquemaCaixa.safeParse(c); return p.success ? [p.data] : []; })
      .map((c) => ({ nome: c.nome, y0: c.caixa[0] / 10, x0: c.caixa[1] / 10, y1: c.caixa[2] / 10, x1: c.caixa[3] / 10 }))
      .filter((c) => c.y1 > c.y0 && c.x1 > c.x0);
    const variasPlantas = r.variasPlantas || caixas.length > 1;

    const confianca = Math.round(normalizarConfianca(r.confianca) * 10) / 10;
    const estado = normalizarEstado(r.estadoSeguranca, confianca, variasPlantas);
    const { supabase, userId } = context;
    // RF06: os bloqueios do UC01 ficam auditados, sem as fotografias (RNF-EXT-01).
    const identificacao = { modelo: MODELO, fotos: data.imagens.length, nomeComum: r.nomeComum, nomeCientifico: r.nomeCientifico, confianca, variasPlantas };
    if (estado === "DESCONHECIDA") {
      const motivo = variasPlantas
        ? "Há mais de uma planta na imagem. Centre apenas uma."
        : confianca < 98
          ? `Confiança de ${confianca}% para ${r.nomeComum} (mínimo 98%). Adicione outra foto da mesma planta ou tire outra com melhor luz e enquadramento.`
          : "Não foi possível identificar a planta com segurança. Tire outra foto com melhor luz.";
      await registarBloqueio(supabase, {
        utilizadorId: userId, origem: "BLOQUEIO_DESCONHECIDA", prompt: SISTEMA_ID,
        detalhe: { ...identificacao, estadoIA: r.estadoSeguranca, motivo },
      });
      return { reconhecida: false as const, motivo, palpite: r.nomeComum, confianca, caixas };
    }
    const auditarToxica = (planta: { codigo: string; estado_seguranca: string }) =>
      planta.estado_seguranca === "TOXICA"
        ? registarBloqueio(supabase, {
            utilizadorId: userId, origem: "BLOQUEIO_TOXICA", prompt: SISTEMA_ID,
            detalhe: { ...identificacao, codigo: planta.codigo, motivo: "Planta tóxica: receitas bloqueadas." },
          })
        : Promise.resolve();

    if (r.nomeCientifico) {
      const { data: existente, error: erroCatalogo } = await supabase.from("plantas").select("*").ilike("nome_cientifico", r.nomeCientifico).maybeSingle();
      if (erroCatalogo) throw new Error("Não foi possível consultar o catálogo botânico.");
      if (existente) {
        // Uma fotografia melhor desta espécie eleva a confiança guardada no catálogo (nunca a baixa).
        if (confianca > Number(existente.nivel_confianca)) await elevarConfiancaCatalogo(existente.id, confianca);
        await auditarToxica(existente);
        return { reconhecida: true as const, caixas, planta: { ...paraPlantData(existente as PlantaRow), confidenceScore: confianca } };
      }
    }

    const codigo = `IA_${(r.nomeCientifico || r.nomeComum).toUpperCase().replace(/[^A-Z0-9]+/g, "_").slice(0, 40)}_${crypto.randomUUID().slice(0, 6)}`;
    const selo = r.selo || (estado === "TOXICA" ? "TÓXICA · NÃO CONSUMIR" : r.regraTermica ? "COMESTÍVEL · REGRA TÉRMICA OBRIGATÓRIA" : "COMESTÍVEL");
    const { data: nova, error } = await supabase.from("plantas").insert({
      codigo, nome_comum: r.nomeComum, nome_cientifico: r.nomeCientifico || r.nomeComum, nivel_confianca: confianca,
      estado_seguranca: estado, regra_termica_obrigatoria: estado === "TOXICA" ? null : r.regraTermica,
      selo_toxicidade: selo, aviso_critico: r.avisoCritico || null, requisito_preparacao: r.requisitoPreparacao,
      caracteristicas_botanicas: r.caracteristicas, imagem_url: "", criada_por: userId,
    }).select("*").single();
    if (error || !nova) throw new Error("Não foi possível guardar a planta identificada.");
    await auditarToxica(nova);
    return { reconhecida: true as const, caixas, planta: paraPlantData(nova as PlantaRow) };
  });

const SISTEMA_CHEF = `És o Chef Botânico do GreenChef e conversas com o utilizador sobre a receita atual, em português de Portugal, de forma breve e simpática.
Podes sugerir substituições, ajustar porções e esclarecer dúvidas. Se alterares a receita, devolve-a completa, com a planta silvestre (isWild=true); nas quantidades dos outros ingredientes usa de preferência g ou ml, mas medidas caseiras são aceites (temperos "q.b."; temperaturas sempre em °C).
SEGURANÇA (inegociável): nunca autorizes saltar ou encurtar a regra térmica da planta, nem consumo cru, nem usar plantas tóxicas; nesses casos recusa e marca alertaSeguranca=true.
Responde APENAS com JSON: {"resposta":string,"alertaSeguranca":boolean,"receitaAtualizada":null|{"titulo":string,"ingredientes":[{"name":string,"amount":string,"isWild":boolean,"isSubstituted"?:boolean}],"passos":[{"instruction":string,"detail"?:string}]}}`;

export const conversarChef = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      receitaId: z.string().uuid(),
      // O limite de MAX_MENSAGEM_CHAT é verificado no handler, para que a rejeição fique auditada.
      mensagem: z.string().trim().min(1).max(2000),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: receita, error } = await supabase.from("receitas").select("*").eq("id", data.receitaId).single();
    if (error || !receita) throw new Error("Receita não encontrada.");
    // RNF-PROD-02: mensagens do utilizador com no máximo MAX_MENSAGEM_CHAT caracteres; a recusa é auditada (RF06).
    if (data.mensagem.length > MAX_MENSAGEM_CHAT) {
      const motivo = `A mensagem tem de ter no máximo ${MAX_MENSAGEM_CHAT} caracteres.`;
      await registarBloqueio(supabase, {
        utilizadorId: userId, origem: "INPUT_REJEITADO",
        detalhe: { motivo, receitaId: receita.id, caracteres: data.mensagem.length, mensagem: data.mensagem },
      });
      throw new Error(motivo);
    }
    // O contexto da conversa vem das mensagens guardadas (MensagemChat), não do browser: últimas 19 + a nova.
    const { data: anteriores, error: em } = await supabase.from("mensagens_chat").select("remetente, conteudo")
      .eq("receita_id", receita.id).order("created_at", { ascending: false }).limit(19);
    if (em) throw new Error("Não foi possível carregar a conversa.");
    const atual = paraReceita(receita);
    const conversa = [...anteriores.reverse(), { remetente: "UTILIZADOR" as const, conteudo: data.mensagem }]
      .map((m) => `${m.remetente === "UTILIZADOR" ? "Utilizador" : "Chef"}: ${m.conteudo}`).join("\n");
    const prompt = `Regra térmica da planta: ${receita.aviso_termico_destacado ?? "nenhuma"}
Receita atual: ${JSON.stringify({ titulo: atual.title, ingredientes: atual.ingredients, passos: atual.steps })}
Conversa:
${conversa}`;
    // DC-06: cada chamada à IA no chat também gera um registo de auditoria (origem CHAT), com ou sem sucesso,
    // ligado ao pedido que originou a receita. Sem registo, a resposta não é devolvida.
    const auditar = (resposta: Record<string, unknown>) =>
      registarAuditoria(supabase, {
        utilizadorId: userId, pedidoId: receita.pedido_id, origem: "CHAT", prompt: `${SISTEMA_CHEF}\n---\n${prompt}`,
        resposta: { modelo: MODELO, receitaId: receita.id, ...resposta },
      });
    let json: unknown, bruto: string;
    try {
      ({ json, bruto } = await pedirJson(SISTEMA_CHEF, prompt));
    } catch (e) {
      const mensagem = e instanceof Error ? e.message : "Erro inesperado na IA.";
      await auditar({ bruto: e instanceof ErroIA ? e.bruto : null, erro: mensagem });
      throw new Error(mensagem);
    }
    // RN-04: a receita alterada pelo chat passa pela mesma validação estrita (sem valores por omissão).
    const parsed = z.object({
      resposta: z.string().min(1).max(3000),
      alertaSeguranca: z.boolean(),
      receitaAtualizada: z.object({
        titulo: z.string().trim().min(1).max(160),
        ingredientes: z.array(z.object({ name: z.string().trim().min(1).max(120), amount: z.string().trim().min(1).max(120), isWild: z.boolean(), isSubstituted: z.boolean().optional() })).min(1).max(40),
        passos: z.array(z.object({ instruction: z.string().trim().min(1).max(800), detail: z.string().max(800).optional() })).min(1).max(30),
      }).nullable(),
    }).safeParse(json);
    // O aviso térmico é reposto por garantirAvisoTermico, por isso não é exigido à IA aqui.
    const motivo = !parsed.success
      ? "A IA devolveu uma resposta fora do esquema definido. Tente novamente."
      : parsed.data.receitaAtualizada ? verificarConformidadeReceita(parsed.data.receitaAtualizada, null) : null;
    await auditar({ bruto, ...(motivo ? { erro: motivo } : {}) });
    if (!parsed.success || motivo) throw new Error(motivo ?? "A IA devolveu uma resposta inválida.");
    const r = parsed.data;

    // MensagemChat: guarda a pergunta e a resposta (com a marca de Safety Override) antes de alterar a receita.
    // Carimbos explícitos: inseridas juntas, teriam o mesmo now() e a ordem da conversa ficaria ambígua.
    // Num insert de várias linhas, colunas omitidas numa linha vão como NULL (não usam o DEFAULT): preencher todas.
    const agora = Date.now();
    const { data: guardadas, error: eg } = await supabase.from("mensagens_chat").insert([
      { receita_id: receita.id, utilizador_id: userId, remetente: "UTILIZADOR", conteudo: data.mensagem, alerta_seguranca: false, created_at: new Date(agora).toISOString() },
      { receita_id: receita.id, utilizador_id: userId, remetente: "CHEF", conteudo: r.resposta, alerta_seguranca: r.alertaSeguranca, created_at: new Date(agora + 1).toISOString() },
    ]).select("*");
    if (eg) console.error("mensagens_chat", eg);
    if (eg || !guardadas || guardadas.length !== 2) throw new Error("Não foi possível guardar a conversa. Tente novamente.");

    let nova = null;
    if (r.receitaAtualizada) {
      const ingredientes = r.receitaAtualizada.ingredientes.map((i, idx) => ({ id: String(idx + 1), ...i }));
      const passos = garantirAvisoTermico(
        r.receitaAtualizada.passos.map((p, i) => ({ number: i + 1, instruction: p.instruction, isCriticalSafety: false, ...(p.detail ? { detail: p.detail } : {}) })),
        receita.aviso_termico_destacado,
      );
      const { data: upd, error: ue } = await supabase.from("receitas").update({
        titulo: r.receitaAtualizada.titulo,
        ingredientes_formatados: JSON.parse(JSON.stringify(ingredientes)) as NonNullable<Json>,
        passos_confeccao: JSON.parse(JSON.stringify(passos)) as NonNullable<Json>,
      }).eq("id", data.receitaId).select("*").single();
      if (!ue && upd) nova = paraReceita(upd);
    }
    const [pergunta, respostaChef] = [...guardadas].sort((a, b) => a.created_at.localeCompare(b.created_at)).map(paraMensagem);
    return { resposta: r.resposta, alertaSeguranca: r.alertaSeguranca, receita: nova, pergunta: pergunta!, respostaChef: respostaChef! };
  });
