import { afterEach, describe, expect, it, vi } from "vitest";
import { identificarComPlantNet } from "./plantnet.server";

// 1×1 JPEG/PNG mínimos: só interessa que sejam data URLs base64 válidos.
const JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==";
const PNG = "data:image/png;base64,iVBORw0KGgo=";

const respostaOk = {
  bestMatch: "Taraxacum officinale F.H.Wigg.",
  results: [
    {
      score: 0.93,
      species: {
        scientificNameWithoutAuthor: "Taraxacum officinale",
        scientificName: "Taraxacum officinale F.H.Wigg.",
        commonNames: ["Dente-de-leão"],
      },
    },
  ],
};

afterEach(() => vi.unstubAllGlobals());

function simularFetch(status: number, corpo: unknown = respostaOk) {
  const fetchMock = vi.fn(
    async (_url: URL, _init: RequestInit) => new Response(JSON.stringify(corpo), { status }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("identificarComPlantNet", () => {
  it("envia uma entrada images + organs por fotografia, pela ordem dada", async () => {
    const fetchMock = simularFetch(200);
    const r = await identificarComPlantNet(
      [
        { imagem: JPEG, orgao: "auto" },
        { imagem: PNG, orgao: "flower" },
        { imagem: JPEG, orgao: "leaf" },
      ],
      "chave-teste",
    );
    expect(r[0]).toMatchObject({ nomeCientifico: "Taraxacum officinale", confianca: 93 });

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url.pathname).toBe("/v2/identify/k-southwestern-europe");
    expect(url.searchParams.get("api-key")).toBe("chave-teste");
    expect(url.searchParams.get("nb-results")).toBe("20");
    const form = init.body as FormData;
    expect(form.getAll("organs")).toEqual(["auto", "flower", "leaf"]);
    const imagens = form.getAll("images") as File[];
    expect(imagens.map((f) => f.type)).toEqual(["image/jpeg", "image/png", "image/jpeg"]);
    expect(imagens.map((f) => f.name)).toEqual([
      "fotografia-1.jpg",
      "fotografia-2.png",
      "fotografia-3.jpg",
    ]);
  });

  it("devolve [] quando a Pl@ntNet responde 404 (espécie não encontrada)", async () => {
    simularFetch(404, { message: "Species not found" });
    expect(await identificarComPlantNet([{ imagem: JPEG, orgao: "auto" }], "k")).toEqual([]);
  });

  it("traduz chave inválida e limite diário em mensagens claras", async () => {
    simularFetch(401);
    await expect(identificarComPlantNet([{ imagem: JPEG, orgao: "auto" }], "k")).rejects.toThrow(
      /chave da Pl@ntNet/,
    );
    simularFetch(429);
    await expect(identificarComPlantNet([{ imagem: JPEG, orgao: "auto" }], "k")).rejects.toThrow(
      /limite diário/,
    );
  });

  it("distingue IP/domínio não autorizado de chave inválida", async () => {
    simularFetch(403, { message: "error: remote IP not allowed" });
    await expect(identificarComPlantNet([{ imagem: JPEG, orgao: "auto" }], "k")).rejects.toThrow(
      /não está autorizado/,
    );
  });

  it("recusa formatos que a Pl@ntNet não aceita, sem chamar a API", async () => {
    const fetchMock = simularFetch(200);
    await expect(
      identificarComPlantNet([{ imagem: "data:image/webp;base64,AAAA", orgao: "auto" }], "k"),
    ).rejects.toThrow(/JPEG ou PNG/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
