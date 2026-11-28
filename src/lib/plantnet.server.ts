import { interpretarRespostaPlantNet, type IdentificacaoPlantNet } from "./plantnet";

function dataUrlParaBlob(dataUrl: string): Blob {
  const correspondencia = /^data:(image\/(?:jpeg|png));base64,(.+)$/s.exec(dataUrl);
  if (!correspondencia) throw new Error("A Pl@ntNet aceita apenas fotografias JPEG ou PNG.");
  try {
    const binario = atob(correspondencia[2]!);
    const bytes = Uint8Array.from(binario, (caracter) => caracter.charCodeAt(0));
    return new Blob([bytes.buffer as ArrayBuffer], { type: correspondencia[1]! });
  } catch {
    throw new Error("Não foi possível ler a fotografia. Tente outra imagem JPEG ou PNG.");
  }
}

/** Envia a fotografia apenas à Pl@ntNet; a chave é recebida do handler autenticado. */
export async function identificarComPlantNet(imagem: string, apiKey: string): Promise<IdentificacaoPlantNet | null> {
  const blob = dataUrlParaBlob(imagem);
  const extensao = blob.type === "image/png" ? "png" : "jpg";
  const form = new FormData();
  form.append("images", blob, `fotografia.${extensao}`);
  form.append("organs", "auto");

  const url = new URL("https://my-api.plantnet.org/v2/identify/k-southwestern-europe");
  url.searchParams.set("api-key", apiKey);
  url.searchParams.set("lang", "pt");
  url.searchParams.set("nb-results", "5");
  url.searchParams.set("include-related-images", "false");

  let resposta: Response;
  try {
    resposta = await fetch(url, {
      method: "POST",
      body: form,
      redirect: "manual",
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new Error("Não foi possível contactar a Pl@ntNet. Verifique a sua ligação e tente novamente.");
  }

  if (resposta.status === 404) return null;
  if (resposta.status === 401 || resposta.status === 403) {
    throw new Error("A chave da Pl@ntNet não foi aceite. Atualize-a nas configurações do projeto.");
  }
  if (resposta.status === 429) {
    throw new Error("O limite diário de identificações da Pl@ntNet foi atingido. Tente novamente amanhã.");
  }
  if (!resposta.ok) {
    console.error("Pl@ntNet respondeu com HTTP", resposta.status);
    throw new Error("A Pl@ntNet não conseguiu analisar a fotografia. Tente novamente dentro de momentos.");
  }

  let json: unknown;
  try {
    json = await resposta.json();
  } catch {
    throw new Error("A Pl@ntNet devolveu uma resposta inválida. Tente novamente.");
  }
  return interpretarRespostaPlantNet(json);
}
