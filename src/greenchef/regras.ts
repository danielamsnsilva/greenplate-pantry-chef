export type EstadoSeguranca = "SEGURA" | "SEGURA_COM_RESTRICOES" | "TOXICA" | "DESCONHECIDA";

/** PedidoReceita.validarPedido — regras do diagrama de classes. */
export function validarPedido(p: {
  estadoSeguranca: EstadoSeguranca;
  responsabilidadeConfirmada: boolean;
}): { valido: true } | { valido: false; motivo: string } {
  if (p.estadoSeguranca === "TOXICA") return { valido: false, motivo: "Planta tóxica: não é possível gerar receita." };
  if (p.estadoSeguranca === "DESCONHECIDA") return { valido: false, motivo: "Planta desconhecida: identificação insuficiente." };
  if (!p.responsabilidadeConfirmada) return { valido: false, motivo: "É necessário confirmar a responsabilidade." };
  return { valido: true };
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
