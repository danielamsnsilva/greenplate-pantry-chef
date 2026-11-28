import { describe, expect, it } from "vitest";
import { interpretarRespostaPlantNet, RESULTADOS_PLANTNET } from "./plantnet";

const especie = (score: number, nome: string, comuns: string[] = [], genero?: string) => ({
  score,
  species: {
    scientificNameWithoutAuthor: nome,
    scientificName: `${nome} L.`,
    commonNames: comuns,
    ...(genero ? { genus: { scientificNameWithoutAuthor: genero } } : {}),
  },
});

describe("interpretarRespostaPlantNet", () => {
  it("converte a pontuação em percentagem e usa o nome comum em português", () => {
    expect(
      interpretarRespostaPlantNet({
        bestMatch: "Taraxacum officinale F.H.Wigg.",
        results: [
          especie(0.987, "Taraxacum officinale", ["Dente-de-leão", "Taráxaco"], "Taraxacum"),
        ],
      }),
    ).toEqual([
      {
        nomeComum: "Dente-de-leão",
        nomeCientifico: "Taraxacum officinale",
        genero: "Taraxacum",
        confianca: 98.7,
      },
    ]);
  });

  it("ordena por confiança e usa a primeira palavra do nome quando falta o género", () => {
    const r = interpretarRespostaPlantNet({
      bestMatch: "",
      results: [especie(0.05, "Dd dd"), especie(0.6, "Aa aa"), especie(0.2, "Bb bb")],
    });
    expect(r.map((c) => c.nomeCientifico)).toEqual(["Aa aa", "Bb bb", "Dd dd"]);
    expect(r[0]!.genero).toBe("Aa");
  });

  it("mantém a precisão para poder somar espécies e limita o número de resultados", () => {
    const muitas = Array.from({ length: 30 }, (_, i) => especie(0.0123, `Taraxacum sp${i}`));
    const r = interpretarRespostaPlantNet({ bestMatch: "", results: muitas });
    expect(r).toHaveLength(RESULTADOS_PLANTNET);
    expect(r[0]!.confianca).toBe(1.23);
  });

  it("não inventa uma identificação quando a Pl@ntNet não devolve espécies", () => {
    expect(interpretarRespostaPlantNet({ bestMatch: "", results: [] })).toEqual([]);
  });
});
