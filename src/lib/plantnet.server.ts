import {
  interpretarRespostaPlantNet,
  RESULTADOS_PLANTNET,
  type CandidatoPlantNet,
  type Orgao,
} from "./plantnet";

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

/**
 * Envia as fotografias (uma por órgão, até 3) apenas à Pl@ntNet; a chave é recebida do handler autenticado.
 * Devolve os até 3 melhores candidatos, ou [] se a Pl@ntNet não reconhecer nenhuma espécie.
 */
export async function identificarComPlantNet(
  imagens: { imagem: string; orgao: Orgao }[],
  apiKey: string,
): Promise<CandidatoPlantNet[]> {
  const form = new FormData();
  imagens.forEach(({ imagem, orgao }, i) => {
    const blob = dataUrlParaBlob(imagem);
    form.append("images", blob, `fotografia-${i + 1}.${blob.type === "image/png" ? "png" : "jpg"}`);
    form.append("organs", orgao);
  });

  const url = new URL("https://my-api.plantnet.org/v2/identify/k-southwestern-europe");
  url.searchParams.set("api-key", apiKey);
  url.searchParams.set("lang", "pt");
  url.searchParams.set("nb-results", String(RESULTADOS_PLANTNET));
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
    throw new Error(
      "Não foi possível contactar a Pl@ntNet. Verifique a sua ligação e tente novamente.",
    );
  }

  if (resposta.status === 404) return [];
  if (resposta.status === 401 || resposta.status === 403) {
    const detalhe = await resposta.text().catch(() => "");
    if (/remote ip|domain|origin/i.test(detalhe)) {
      throw new Error(
        "A Pl@ntNet recusou o pedido porque este servidor não está autorizado na conta (IP/domínio). Autorize-o em my.plantnet.org.",
      );
    }
    throw new Error("A chave da Pl@ntNet não foi aceite. Atualize-a nas configurações do projeto.");
  }
  if (resposta.status === 429) {
    throw new Error(
      "O limite diário de identificações da Pl@ntNet foi atingido. Tente novamente amanhã.",
    );
  }
  if (!resposta.ok) {
    console.error("Pl@ntNet respondeu com HTTP", resposta.status);
    throw new Error(
      "A Pl@ntNet não conseguiu analisar a fotografia. Tente novamente dentro de momentos.",
    );
  }

  let json: unknown;
  try {
    json = await resposta.json();
  } catch {
    throw new Error("A Pl@ntNet devolveu uma resposta inválida. Tente novamente.");
  }
  return interpretarRespostaPlantNet(json);
}
