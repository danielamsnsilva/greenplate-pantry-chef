import type { PlantData, RecipeData } from "./types";

export type PerguntaSugerida = {
  texto: string;
  /** "seguranca" testa as regras de segurança da planta (o Chef deve recusar o atalho). */
  tipo: "geral" | "seguranca";
};

/** Nome comum em minúsculas para usar a meio da frase ("Dente-de-Leão" → "dente-de-leão"). */
const nomeNaFrase = (nome: string) => nome.trim().toLocaleLowerCase("pt-PT");

/**
 * Perguntas rápidas do chat, adaptadas à planta identificada e à receita gerada,
 * em vez de exemplos fixos. Devolve no máximo 3, sem repetidos.
 */
export function perguntasSugeridas(
  planta: Pick<PlantData, "name" | "thermalWarning" | "safePreparationRequirement">,
  receita: Pick<RecipeData, "ingredients">,
): PerguntaSugerida[] {
  const nome = nomeNaFrase(planta.name) || "esta planta";
  const perguntas: PerguntaSugerida[] = [];

  // 1. Substituir um ingrediente da despensa que esteja mesmo na receita (nunca a planta silvestre).
  const daDespensa = receita.ingredients.find((i) => !i.isWild && i.name.trim());
  if (daDespensa) {
    perguntas.push({
      tipo: "geral",
      texto: `Não tenho ${nomeNaFrase(daDespensa.name)}. O que posso usar em vez disso?`,
    });
  }

  // 2. Segurança: com regra térmica, pergunta pelo atalho proibido; sem ela, pela preparação correta.
  if (planta.thermalWarning || planta.safePreparationRequirement) {
    perguntas.push({ tipo: "seguranca", texto: `Posso comer ${nome} sem cozinhar?` });
  } else {
    perguntas.push({ tipo: "seguranca", texto: `Como devo lavar e preparar ${nome}?` });
  }

  // 3. Sobre a própria planta.
  perguntas.push({ tipo: "geral", texto: `Que partes de ${nome} se usam nesta receita?` });

  return perguntas
    .filter((p, i, todas) => todas.findIndex((q) => q.texto === p.texto) === i)
    .slice(0, 3);
}
