import { describe, expect, it } from "vitest";
import { eFalhaDeRede } from "./rede";

describe("eFalhaDeRede", () => {
  it.each([
    "Failed to fetch",
    "network error",
    "NetworkError when attempting to fetch resource.",
    "Load failed",
    "The network connection was lost.",
    "The Internet connection appears to be offline.",
  ])("reconhece a falha do browser: %s", (mensagem) => {
    expect(eFalhaDeRede(new TypeError(mensagem))).toBe(true);
  });

  it("não confunde erros do servidor ou de código com falhas de rede", () => {
    expect(eFalhaDeRede(new Error("A IA não conseguiu responder. Tente novamente."))).toBe(false);
    expect(eFalhaDeRede(new TypeError("x is not a function"))).toBe(false);
    expect(eFalhaDeRede(undefined)).toBe(false);
  });
});
