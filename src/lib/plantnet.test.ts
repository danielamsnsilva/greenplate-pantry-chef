import { describe, expect, it } from "vitest";
import { interpretarRespostaPlantNet } from "./plantnet";
import { normalizarEstado } from "@/greenchef/regras";

const resposta = (score: number) => ({
  bestMatch: "Taraxacum officinale F.H.Wigg.",
  results: [{
    score,
    species: {
      scientificNameWithoutAuthor: "Taraxacum officinale",
      scientificName: "Taraxacum officinale F.H.Wigg.",
      commonNames: ["Dente-de-leão", "Taráxaco"],
    },
  }],
});

describe("interpretarRespostaPlantNet", () => {
  it("converte a pontuação da Pl@ntNet em percentagem e usa o nome comum em português", () => {
    expect(interpretarRespostaPlantNet(resposta(0.987))).toEqual({
      nomeComum: "Dente-de-leão",
      nomeCientifico: "Taraxacum officinale",
      confianca: 98.7,
    });
  });

  it("mantém o bloqueio quando a melhor pontuação é inferior a 98%", () => {
    const identificacao = interpretarRespostaPlantNet(resposta(0.979));
    expect(identificacao?.confianca).toBe(97.9);
    expect(normalizarEstado("SEGURA", identificacao?.confianca ?? 0)).toBe("DESCONHECIDA");
  });

  it("não inventa uma identificação quando a Pl@ntNet não devolve espécies", () => {
    expect(interpretarRespostaPlantNet({ bestMatch: "", results: [] })).toBeNull();
  });
});
