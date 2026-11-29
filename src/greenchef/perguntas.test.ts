import { describe, expect, it } from "vitest";
import { perguntasSugeridas } from "./perguntas";

const ingredientes = [
  { id: "1", name: "Folhas de dente-de-leão", amount: "100 g", isWild: true },
  { id: "2", name: "Ovos", amount: "2", isWild: false },
  { id: "3", name: "Azeite", amount: "1 colher", isWild: false },
];

describe("perguntasSugeridas", () => {
  it("usa a planta identificada e um ingrediente da despensa, não os exemplos fixos", () => {
    const r = perguntasSugeridas(
      { name: "Dente-de-Leão", thermalWarning: "Ferver durante 5 minutos." },
      { ingredients: ingredientes },
    );
    expect(r.map((p) => p.texto)).toEqual([
      "Não tenho ovos. O que posso usar em vez disso?",
      "Posso comer dente-de-leão sem cozinhar?",
      "Que partes de dente-de-leão se usam nesta receita?",
    ]);
    expect(r.some((p) => /batatas|arroz|salada crua/i.test(p.texto))).toBe(false);
    expect(r[1]!.tipo).toBe("seguranca");
  });

  it("sem regra térmica pergunta pela preparação correta em vez de comer cru", () => {
    const r = perguntasSugeridas({ name: "Beldroega" }, { ingredients: ingredientes });
    expect(r[1]).toEqual({ tipo: "seguranca", texto: "Como devo lavar e preparar beldroega?" });
  });

  it("nunca sugere substituir a planta silvestre e omite a troca sem ingredientes da despensa", () => {
    const r = perguntasSugeridas(
      { name: "Urtiga", thermalWarning: "Cozer." },
      { ingredients: [ingredientes[0]!] },
    );
    expect(r).toHaveLength(2);
    expect(r.some((p) => p.texto.includes("Não tenho"))).toBe(false);
  });
});
