import { describe, it, expect } from "vitest";
import {
  LIMITE_RECEITAS_TRIAL,
  podeGerarReceita,
  anonimizarIp,
  ipDosCabecalhos,
  origemAuditoria,
  traduzirErroAuth,
} from "./sessao";

describe("podeGerarReceita", () => {
  it("contas não têm limite", () => {
    expect(podeGerarReceita("CONTA", 999).permitido).toBe(true);
  });
  it("trial permite até ao limite", () => {
    expect(podeGerarReceita("TRIAL", LIMITE_RECEITAS_TRIAL - 1).permitido).toBe(true);
    expect(podeGerarReceita("TRIAL", LIMITE_RECEITAS_TRIAL).permitido).toBe(false);
  });
});

describe("anonimizarIp", () => {
  it("trunca IPv4 para /24", () => expect(anonimizarIp("203.0.113.57")).toBe("203.0.113.0"));
  it("trata IPv4 mapeado em IPv6", () => expect(anonimizarIp("::ffff:10.1.2.3")).toBe("10.1.2.0"));
  it("trunca IPv6 para /48", () =>
    expect(anonimizarIp("2001:db8:85a3:8d3:1319:8a2e:370:7348")).toBe("2001:db8:85a3::/48"));
  it("IPv6 comprimido", () => expect(anonimizarIp("2001:db8::1")).toBe("2001:db8:0::/48"));
  it("rejeita lixo", () => {
    expect(anonimizarIp("999.1.1.1")).toBeNull();
    expect(anonimizarIp("abc")).toBeNull();
    expect(anonimizarIp(null)).toBeNull();
  });
});

describe("ipDosCabecalhos", () => {
  it("usa o primeiro endereço de x-forwarded-for", () => {
    const h = new Headers({ "x-forwarded-for": "198.51.100.7, 10.0.0.1", "x-real-ip": "10.0.0.1" });
    expect(ipDosCabecalhos(h)).toBe("198.51.100.7");
  });
  it("recorre a x-real-ip", () => {
    expect(ipDosCabecalhos(new Headers({ "x-real-ip": "198.51.100.8" }))).toBe("198.51.100.8");
  });
});

describe("origemAuditoria", () => {
  it("marca sessões anónimas como TRIAL e nunca guarda o IP completo", () => {
    const o = origemAuditoria({ userId: "u1", anonimo: true, ip: "198.51.100.7", userAgent: "UA" });
    expect(o).toEqual({
      tipoSessao: "TRIAL",
      utilizadorId: "u1",
      ipAnonimizado: "198.51.100.0",
      userAgent: "UA",
    });
  });
});

describe("traduzirErroAuth", () => {
  it("traduz credenciais inválidas", () => {
    expect(traduzirErroAuth(new Error("Invalid login credentials"))).toBe(
      "Email ou palavra-passe incorretos.",
    );
  });
  it("tem mensagem genérica", () => {
    expect(traduzirErroAuth(new Error("weird"))).toMatch(/Tente novamente/);
  });
});
