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
