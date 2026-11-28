import { z } from "zod";

const respostaPlantNetSchema = z.object({
  bestMatch: z.string().trim().max(200).catch(""),
  results: z.array(z.object({
    score: z.coerce.number().min(0).max(1),
    species: z.object({
      scientificNameWithoutAuthor: z.string().trim().max(160).catch(""),
      scientificName: z.string().trim().max(200).catch(""),
      commonNames: z.array(z.string().trim().min(1).max(120)).max(20).catch([]),
    }),
  })).max(20).catch([]),
});

export type IdentificacaoPlantNet = {
  nomeComum: string;
  nomeCientifico: string;
  confianca: number;
};

/** Lê apenas o melhor resultado da Pl@ntNet; a API devolve os resultados por confiança decrescente. */
export function interpretarRespostaPlantNet(input: unknown): IdentificacaoPlantNet | null {
  const parsed = respostaPlantNetSchema.safeParse(input);
  if (!parsed.success) throw new Error("A Pl@ntNet devolveu uma resposta inválida. Tente novamente.");
  const melhor = parsed.data.results[0];
  if (!melhor) return null;
  const nomeCientifico = melhor.species.scientificNameWithoutAuthor || melhor.species.scientificName || parsed.data.bestMatch;
  if (!nomeCientifico) return null;
  return {
    nomeComum: melhor.species.commonNames[0] || nomeCientifico,
    nomeCientifico,
    confianca: Math.round(melhor.score * 1000) / 10,
  };
}
