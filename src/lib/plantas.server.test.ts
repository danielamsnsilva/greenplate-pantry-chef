import { beforeEach, describe, expect, it, vi } from "vitest";

const chamadas: { metodo: string; args: unknown[] }[] = [];
let erroUpdate: { message: string } | null = null;

vi.mock("@/integrations/supabase/client.server", () => {
  const query = {
    update: (...args: unknown[]) => (chamadas.push({ metodo: "update", args }), query),
    eq: (...args: unknown[]) => (chamadas.push({ metodo: "eq", args }), query),
    lt: (...args: unknown[]) => (
      chamadas.push({ metodo: "lt", args }),
      Promise.resolve({ error: erroUpdate })
    ),
  };
  return {
    supabaseAdmin: {
      from: (tabela: string) => (chamadas.push({ metodo: "from", args: [tabela] }), query),
    },
  };
});

import { elevarConfiancaCatalogo } from "./plantas.server";

beforeEach(() => {
  chamadas.length = 0;
  erroUpdate = null;
});

describe("elevarConfiancaCatalogo", () => {
  it("só atualiza nivel_confianca, dessa planta, e apenas se o valor guardado for menor", async () => {
    await elevarConfiancaCatalogo("planta-1", 99.4);
    expect(chamadas).toEqual([
      { metodo: "from", args: ["plantas"] },
      { metodo: "update", args: [{ nivel_confianca: 99.4 }] },
      { metodo: "eq", args: ["id", "planta-1"] },
      { metodo: "lt", args: ["nivel_confianca", 99.4] },
    ]);
  });

  it("não interrompe a identificação se a atualização falhar", async () => {
    erroUpdate = { message: "permission denied" };
    const erro = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(elevarConfiancaCatalogo("planta-1", 99.4)).resolves.toBeUndefined();
    expect(erro).toHaveBeenCalled();
    erro.mockRestore();
  });
});
