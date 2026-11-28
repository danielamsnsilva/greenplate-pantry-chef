import { describe, expect, it } from "vitest";
import { agregarGenerosSeguros, combinarIdentificacao, mesmaEspecie } from "./confianca";

const pn = (confianca: number, nomeCientifico = "Taraxacum officinale") => [
  { nomeComum: "Dente-de-leão", nomeCientifico, confianca },
];
const gm = (
  confianca: number,
  nomeCientifico = "Taraxacum officinale F.H.Wigg.",
  variasPlantas = false,
) => ({ nomeComum: "Dente-de-leão", nomeCientifico, confianca, variasPlantas });

describe("mesmaEspecie", () => {
  it("ignora autor, maiúsculas e subespécie", () => {
    expect(mesmaEspecie("Taraxacum officinale F.H.Wigg.", "taraxacum officinale")).toBe(true);
    expect(mesmaEspecie("Foeniculum vulgare subsp. piperitum", "Foeniculum vulgare Mill.")).toBe(
      true,
    );
    expect(mesmaEspecie("Smilax aspera L.", "Smilax aspera")).toBe(true);
    expect(mesmaEspecie("Mentha × piperita", "Mentha piperita")).toBe(true);
  });
  it("não aceita só o género", () => {
    expect(mesmaEspecie("Taraxacum", "Taraxacum")).toBe(false);
    expect(mesmaEspecie("Conium maculatum", "Daucus carota")).toBe(false);
  });
});

describe("combinarIdentificacao", () => {
  it("aceita a Pl@ntNet sozinha a partir de 98%", () => {
    const r = combinarIdentificacao(pn(98.7), null);
    expect(r).toMatchObject({ aceite: true, confianca: 98.7, geminiConcorda: false });
  });

  it("aceita 92% da Pl@ntNet quando o Gemini concorda (teto de 80% para o Gemini)", () => {
    const r = combinarIdentificacao(pn(92), gm(95));
    expect(r).toMatchObject({ aceite: true, confianca: 98.4, geminiConcorda: true });
  });

  it("aceita exatamente no limiar com 90% + concordância", () => {
    expect(combinarIdentificacao(pn(90), gm(99)).aceite).toBe(true);
  });

  it("bloqueia 85% da Pl@ntNet mesmo com concordância (97%)", () => {
    const r = combinarIdentificacao(pn(85), gm(100));
    expect(r).toMatchObject({ aceite: false, confianca: 97 });
    expect(r.motivo).toContain("outro órgão");
  });

  it("bloqueia quando o Gemini indica outra espécie, mesmo com 99% da Pl@ntNet", () => {
    const r = combinarIdentificacao(pn(99), gm(99, "Conium maculatum"));
    expect(r.aceite).toBe(false);
    expect(r.motivo).toContain("Conium maculatum");
  });

  it("bloqueia quando há várias plantas", () => {
    expect(combinarIdentificacao(pn(99.5), gm(99, "Taraxacum officinale", true)).aceite).toBe(
      false,
    );
  });

  it("bloqueia quando a Pl@ntNet não reconhece nada", () => {
    expect(combinarIdentificacao([], gm(99))).toMatchObject({ aceite: false, confianca: 0 });
  });

  it("aceita confiança do Gemini em escala 0-1", () => {
    expect(combinarIdentificacao(pn(92), gm(0.95)).confianca).toBe(98.4);
  });
});

describe("géneros seguros agregados (dente-de-leão)", () => {
  // Distribuição típica da Pl@ntNet para um dente-de-leão: a pontuação dispersa-se por secções e micro-espécies.
  const taraxacos = [
    {
      nomeComum: "Taraxacum sect. Taraxacum",
      nomeCientifico: "Taraxacum sect. Taraxacum",
      genero: "Taraxacum",
      confianca: 21,
    },
    {
      nomeComum: "Dente-de-leão",
      nomeCientifico: "Taraxacum officinale",
      genero: "Taraxacum",
      confianca: 18.5,
    },
    {
      nomeComum: "Taraxacum erythrospermum",
      nomeCientifico: "Taraxacum erythrospermum",
      genero: "Taraxacum",
      confianca: 15,
    },
    {
      nomeComum: "Taraxacum obovatum",
      nomeCientifico: "Taraxacum obovatum",
      genero: "Taraxacum",
      confianca: 44,
    },
  ];

  it("soma as espécies do género e usa o nome do catálogo", () => {
    const [topo] = agregarGenerosSeguros(taraxacos);
    expect(topo).toMatchObject({
      nomeCientifico: "Taraxacum officinale",
      nomeComum: "Dente-de-leão",
      confianca: 98.5,
      agregadoGenero: true,
    });
  });

  it("aceita o dente-de-leão quando o género soma ≥98%", () => {
    expect(combinarIdentificacao(taraxacos, null)).toMatchObject({
      aceite: true,
      confianca: 98.5,
      nomeCientifico: "Taraxacum officinale",
    });
  });

  it("aceita a concordância do Gemini com qualquer espécie do género", () => {
    // 21 + 18.5 + 15 + 37.5 = 92% no género; com o Gemini a concordar (teto 80%) → 98.4%.
    const parcial = [...taraxacos.slice(0, 3), { ...taraxacos[3]!, confianca: 37.5 }];
    expect(combinarIdentificacao(parcial, null).aceite).toBe(false);
    const r = combinarIdentificacao(parcial, gm(90, "Taraxacum erythrospermum"));
    expect(r).toMatchObject({ aceite: true, geminiConcorda: true, confianca: 98.4 });
  });

  it("bloqueia se o Gemini indicar outro género (ex.: falso dente-de-leão)", () => {
    const r = combinarIdentificacao(taraxacos, gm(90, "Hypochaeris radicata"));
    expect(r.aceite).toBe(false);
  });

  it("não soma géneros fora da lista (ex.: Apiaceae com sósias tóxicas)", () => {
    const r = agregarGenerosSeguros([
      { nomeComum: "Cenoura-brava", nomeCientifico: "Daucus carota", confianca: 60 },
      { nomeComum: "Daucus muricatus", nomeCientifico: "Daucus muricatus", confianca: 39 },
    ]);
    expect(r.map((c) => c.confianca)).toEqual([60, 39]);
    expect(combinarIdentificacao(r, null).aceite).toBe(false);
  });

  it("um género seguro só ganha se a soma superar o melhor candidato de outro género", () => {
    const r = agregarGenerosSeguros([
      { nomeComum: "Hypochaeris radicata", nomeCientifico: "Hypochaeris radicata", confianca: 50 },
      { nomeComum: "Taraxacum a", nomeCientifico: "Taraxacum a", confianca: 30 },
      { nomeComum: "Taraxacum b", nomeCientifico: "Taraxacum b", confianca: 15 },
    ]);
    expect(r[0]!.nomeCientifico).toBe("Hypochaeris radicata");
    expect(r[1]).toMatchObject({ nomeCientifico: "Taraxacum officinale", confianca: 45 });
  });
});
