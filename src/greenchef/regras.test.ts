import { describe, it, expect } from "vitest";
import { validarPedido } from "./regras";

describe("validarPedido", () => {
  it("recusa planta tóxica", () => {
    expect(validarPedido({ estadoSeguranca: "TOXICA", responsabilidadeConfirmada: true }).valido).toBe(false);
  });
  it("recusa planta desconhecida", () => {
    expect(validarPedido({ estadoSeguranca: "DESCONHECIDA", responsabilidadeConfirmada: true }).valido).toBe(false);
  });
  it("recusa sem confirmação de responsabilidade", () => {
    expect(validarPedido({ estadoSeguranca: "SEGURA", responsabilidadeConfirmada: false }).valido).toBe(false);
  });
  it("aceita planta segura com restrições e confirmação", () => {
    expect(validarPedido({ estadoSeguranca: "SEGURA_COM_RESTRICOES", responsabilidadeConfirmada: true }).valido).toBe(true);
  });
});

import { normalizarEstado, garantirAvisoTermico } from "./regras";

describe("normalizarEstado", () => {
  it("confiança abaixo de 98 fica DESCONHECIDA", () => {
    expect(normalizarEstado("SEGURA", 97.9)).toBe("DESCONHECIDA");
  });
  it("confiança de exatamente 98 é aceite", () => {
    expect(normalizarEstado("SEGURA", 98)).toBe("SEGURA");
  });
  it("várias plantas na imagem fica DESCONHECIDA", () => {
    expect(normalizarEstado("SEGURA", 95, true)).toBe("DESCONHECIDA");
  });
  it("mantém TOXICA com confiança alta", () => {
    expect(normalizarEstado("toxica", 99)).toBe("TOXICA");
  });
});

describe("garantirAvisoTermico", () => {
  it("coloca a regra térmica no passo 1 mesmo que a IA a omita", () => {
    const r = garantirAvisoTermico([{ number: 1, instruction: "Bater ovos", isCriticalSafety: false }], "Ferver 5 minutos");
    expect(r[0]?.isCriticalSafety).toBe(true);
    expect(r[0]?.instruction).toContain("Ferver 5 minutos");
    expect(r[1]?.number).toBe(2);
  });
});

describe("confiança em fração", () => {
  it("0.99 conta como 99%", () => {
    expect(normalizarEstado("SEGURA", 0.99)).toBe("SEGURA");
  });
});
