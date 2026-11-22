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
