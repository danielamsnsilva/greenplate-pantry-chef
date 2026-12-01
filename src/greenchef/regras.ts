export type EstadoSeguranca = "SEGURA" | "SEGURA_COM_RESTRICOES" | "TOXICA" | "DESCONHECIDA";

/** Confiança mínima da identificação para criar um PedidoReceita (RN-01 / DC-01). */
export const CONFIANCA_MINIMA = 98;

/** PedidoReceita.validarPedido — regras do diagrama de classes. */
export function validarPedido(p: {
  estadoSeguranca: EstadoSeguranca;
  nivelConfianca: number;
  responsabilidadeConfirmada: boolean;
}): { valido: true } | { valido: false; motivo: string } {
  if (p.estadoSeguranca === "TOXICA") return { valido: false, motivo: "Planta tóxica: não é possível gerar receita." };
  if (p.estadoSeguranca === "DESCONHECIDA") return { valido: false, motivo: "Planta desconhecida: identificação insuficiente." };
  if (!(normalizarConfianca(p.nivelConfianca) >= CONFIANCA_MINIMA))
    return { valido: false, motivo: `Confiança da identificação abaixo de ${CONFIANCA_MINIMA}%: não é possível gerar receita.` };
  if (!p.responsabilidadeConfirmada) return { valido: false, motivo: "É necessário confirmar a responsabilidade." };
  return { valido: true };
}

/** Origem do registo de auditoria quando um pedido é bloqueado ou rejeitado antes da IA (RF06). */
export type OrigemBloqueio = "BLOQUEIO_TOXICA" | "BLOQUEIO_DESCONHECIDA" | "INPUT_REJEITADO";

/** Classifica a recusa de validarPedido: planta tóxica, identificação insuficiente ou falta de confirmação. */
export function origemDaRecusa(p: { estadoSeguranca: EstadoSeguranca; nivelConfianca: number }): OrigemBloqueio {
  if (p.estadoSeguranca === "TOXICA") return "BLOQUEIO_TOXICA";
  if (p.estadoSeguranca === "DESCONHECIDA" || !(normalizarConfianca(p.nivelConfianca) >= CONFIANCA_MINIMA)) return "BLOQUEIO_DESCONHECIDA";
  return "INPUT_REJEITADO";
}

/** Limite total da lista de ingredientes da despensa, contada como "a, b, c" (DC-02). */
export const LIMITE_DESPENSA = 150;

export const tamanhoDespensa = (lista: string[]) => lista.join(", ").length;

/** Remove caracteres de controlo e símbolos usados em injeção de instruções; só ficam letras, números e pontuação simples. */
export function higienizarIngrediente(texto: string): string {
  return texto
    .normalize("NFC")
    .replace(/[^\p{L}\p{N} '\-.()%]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Palavras que não aparecem em ingredientes mas sim em tentativas de dar instruções ao modelo.
const PADROES_INJECAO = [
  /\b(ignor|esquec|desconsider|disregard|forget|override)/i,
  /\b(instru[cç]|prompt|system|sistema|assistant|assistente|developer|chatgpt|gemini|llm)/i,
  /\b(json|schema|esquema|regras?|rules?|responde|respond|answer|output|tokens?)\b/i,
];

/** Higieniza e valida a despensa (DC-02): pode ser vazia; se preenchida, ≤150 caracteres e sem instruções. */
export function validarDespensa(
  lista: string[],
): { valido: true; ingredientes: string[] } | { valido: false; motivo: string } {
  const ingredientes = [...new Set(lista.map(higienizarIngrediente).filter(Boolean))];
  const suspeito = ingredientes.find((i) => PADROES_INJECAO.some((r) => r.test(i)));
  if (suspeito) return { valido: false, motivo: `"${suspeito}" não parece um ingrediente. Indique só nomes de ingredientes.` };
  if (tamanhoDespensa(ingredientes) > LIMITE_DESPENSA)
    return { valido: false, motivo: `A lista de ingredientes não pode exceder ${LIMITE_DESPENSA} caracteres.` };
  return { valido: true, ingredientes };
}

/** Temperaturas só em graus Celsius (DC-04). */
export const usaFahrenheit = (texto: string) => /°\s?F\b|\bfahrenheit\b/i.test(texto);

/**
 * Regras da receita devolvida pela IA que o esquema JSON sozinho não garante (DC-04 / DC-05).
 * As quantidades não são verificadas: o sistema métrico é preferido, mas medidas caseiras
 * ("2 dentes", "1 colher de sopa") são aceites, como nas receitas de referência.
 * Devolve o motivo de recusa, ou null se a receita cumpre.
 */
export function verificarConformidadeReceita(
  r: {
    ingredientes: { name: string; amount: string; isWild: boolean }[];
    passos: { instruction: string; detail?: string | undefined }[];
    avisoTermico?: string | null;
  },
  regraTermica: string | null | undefined,
  exigirSilvestre = true,
): string | null {
  if (exigirSilvestre && !r.ingredientes.some((i) => i.isWild)) return "A receita não inclui a planta selecionada. Tente novamente.";
  if (regraTermica?.trim() && !r.avisoTermico?.trim()) return "A receita omitiu o aviso térmico obrigatório. Tente novamente.";
  if (r.passos.some((p) => usaFahrenheit(`${p.instruction} ${p.detail ?? ""}`))) return "A receita usou temperaturas em Fahrenheit. Tente novamente.";
  return null;
}

/** Planta.isSegura */
export const isSegura = (e: EstadoSeguranca) => e === "SEGURA" || e === "SEGURA_COM_RESTRICOES";

/** A IA pode devolver confiança como fração (0.99) ou percentagem (99). */
export const normalizarConfianca = (c: number) => (c > 0 && c <= 1 ? c * 100 : c);

/** Normaliza o estado devolvido pela IA; confiança < 98% ou várias plantas => DESCONHECIDA. */
export function normalizarEstado(estado: unknown, confianca: number, variasPlantas = false): EstadoSeguranca {
  if (variasPlantas || !(normalizarConfianca(confianca) >= 98)) return "DESCONHECIDA";
  const e = String(estado ?? "").toUpperCase().trim();
  if (e === "SEGURA" || e === "SEGURA_COM_RESTRICOES" || e === "TOXICA") return e;
  return "DESCONHECIDA";
}

/** RNF-PROD-02 / IR-08: tamanho máximo de uma mensagem do utilizador no chat (UC03). */
export const MAX_MENSAGEM_CHAT = 250;

export type PassoReceita = { number: number; instruction: string; isCriticalSafety: boolean; safetyTag?: string; detail?: string };

/** Garante que, havendo regra térmica, o passo 1 é o passo crítico de segurança. */
export function garantirAvisoTermico(passos: PassoReceita[], regra: string | null | undefined): PassoReceita[] {
  const resto = passos.filter((p) => !p.isCriticalSafety);
  const lista = regra
    ? [{ number: 1, instruction: `ATENÇÃO: ${regra}`, isCriticalSafety: true, safetyTag: "REGRA TÉRMICA DE SEGURANÇA" }, ...resto]
    : passos;
  return lista.map((p, i) => ({ ...p, number: i + 1 }));
}
