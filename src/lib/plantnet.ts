import { z } from "zod";

/** Órgãos aceites pela Pl@ntNet; "auto" deixa a API decidir. */
export const ORGAOS = ["auto", "leaf", "flower", "fruit", "bark"] as const;
export type Orgao = (typeof ORGAOS)[number];

/** Quantos resultados pedir: precisamos de vários para somar as espécies de um mesmo género. */
export const RESULTADOS_PLANTNET = 20;

const respostaPlantNetSchema = z.object({
  bestMatch: z.string().trim().max(200).catch(""),
  results: z
    .array(
      z.object({
        score: z.coerce.number().min(0).max(1),
        species: z.object({
          scientificNameWithoutAuthor: z.string().trim().max(160).catch(""),
          scientificName: z.string().trim().max(200).catch(""),
          commonNames: z.array(z.string().trim().min(1).max(120)).catch([]),
          genus: z
            .object({ scientificNameWithoutAuthor: z.string().trim().max(80).catch("") })
            .optional()
            .catch(undefined),
        }),
      }),
    )
    .catch([]),
});

export type CandidatoPlantNet = {
  nomeComum: string;
  nomeCientifico: string;
  /** Género indicado pela Pl@ntNet (ou a primeira palavra do nome científico). */
  genero: string;
  /** Percentagem 0-100, com duas casas decimais (para poder somar sem perder precisão). */
  confianca: number;
};

/** Lê os resultados da Pl@ntNet por confiança decrescente (no máximo RESULTADOS_PLANTNET). */
export function interpretarRespostaPlantNet(input: unknown): CandidatoPlantNet[] {
  const parsed = respostaPlantNetSchema.safeParse(input);
  if (!parsed.success)
    throw new Error("A Pl@ntNet devolveu uma resposta inválida. Tente novamente.");
  return parsed.data.results
    .map((r, i) => {
      const nomeCientifico =
        r.species.scientificNameWithoutAuthor ||
        r.species.scientificName ||
        (i === 0 ? parsed.data.bestMatch : "");
      return {
        nomeComum: r.species.commonNames[0]?.slice(0, 120) || nomeCientifico,
        nomeCientifico,
        genero:
          r.species.genus?.scientificNameWithoutAuthor || nomeCientifico.split(/\s+/)[0] || "",
        confianca: Math.round(r.score * 10000) / 100,
      };
    })
    .filter((c) => c.nomeCientifico)
    .sort((a, b) => b.confianca - a.confianca)
    .slice(0, RESULTADOS_PLANTNET);
}
