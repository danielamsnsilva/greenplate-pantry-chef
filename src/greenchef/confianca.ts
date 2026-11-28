import { normalizarConfianca } from "./regras";

/** Limiar mínimo de confiança para desbloquear uma planta. */
export const CONFIANCA_MINIMA = 98;
/** A confiança declarada pelo Gemini não é calibrada; só conta até este teto (0-1). */
export const TETO_GEMINI = 0.8;

export type CandidatoBotanico = {
  nomeComum: string;
  nomeCientifico: string;
  confianca: number;
  /** Género (minúsculas ou não); se faltar, usa-se a primeira palavra do nome científico. */
  genero?: string;
  /** true quando a confiança é a soma de todas as espécies de um género seguro. */
  agregadoGenero?: boolean;
};

/**
 * Géneros em que a Pl@ntNet divide a pontuação por muitas micro-espécies, mas em que TODAS
 * as espécies têm o mesmo perfil de segurança alimentar, pelo que identificar o género basta.
 * Lista curta e verificada à mão: só acrescentar géneros sem espécies tóxicas.
 * O nome científico indicado é o que existe no catálogo e nas receitas de referência.
 */
export const GENEROS_SEGUROS_AGREGADOS: Record<
  string,
  { nomeCientifico: string; nomeComum: string }
> = {
  // Dente-de-leão: centenas de micro-espécies e secções (ex.: "Taraxacum sect. Taraxacum"), todas comestíveis.
  taraxacum: { nomeCientifico: "Taraxacum officinale", nomeComum: "Dente-de-leão" },
};

export const generoDe = (c: { genero?: string; nomeCientifico: string }) =>
  (c.genero || c.nomeCientifico.trim().split(/\s+/)[0] || "").toLowerCase();

/**
 * Junta num só candidato todas as espécies de cada género de GENEROS_SEGUROS_AGREGADOS,
 * somando as pontuações; os restantes candidatos ficam como estão. Devolve por ordem decrescente.
 */
export function agregarGenerosSeguros(candidatos: CandidatoBotanico[]): CandidatoBotanico[] {
  const somas = new Map<string, number>();
  const resto: CandidatoBotanico[] = [];
  for (const c of candidatos) {
    const g = generoDe(c);
    if (GENEROS_SEGUROS_AGREGADOS[g]) somas.set(g, (somas.get(g) ?? 0) + c.confianca);
    else resto.push(c);
  }
  const agregados = [...somas].map(([g, soma]) => ({
    ...GENEROS_SEGUROS_AGREGADOS[g]!,
    genero: g,
    confianca: Math.min(100, soma),
    agregadoGenero: true,
  }));
  return [...agregados, ...resto].sort((a, b) => b.confianca - a.confianca);
}
export type VerificacaoGemini = {
  nomeComum: string;
  nomeCientifico: string;
  confianca: number;
  variasPlantas: boolean;
};

export type DecisaoIdentificacao = {
  aceite: boolean;
  confianca: number;
  nomeComum: string;
  nomeCientifico: string;
  /** true se o Gemini identificou, de forma independente, a mesma espécie que a Pl@ntNet. */
  geminiConcorda: boolean;
  motivo: string | null;
};

/** Género + epíteto em minúsculas, sem autor nem subespécie ("Taraxacum officinale F.H.Wigg." → "taraxacum officinale"). */
export function binomio(nome: string): string {
  const [genero, epiteto] = nome
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t !== "×" && t !== "x");
  return genero && epiteto ? `${genero} ${epiteto}` : "";
}

export function mesmaEspecie(a: string, b: string): boolean {
  const x = binomio(a);
  return x !== "" && x === binomio(b);
}

const arred = (n: number) => Math.round(n * 10) / 10;

/**
 * Combina a probabilidade da Pl@ntNet com a verificação independente do Gemini.
 * confiança = 1 − (1 − pPlantNet)·(1 − pGemini), com pGemini limitado a TETO_GEMINI e 0 se não concordar.
 * Qualquer desacordo explícito do Gemini bloqueia, independentemente da pontuação (risco alimentar).
 */
export function combinarIdentificacao(
  plantnet: CandidatoBotanico[],
  gemini: VerificacaoGemini | null,
): DecisaoIdentificacao {
  const melhor = agregarGenerosSeguros(plantnet)[0];
  const sugestao =
    "Adicione uma foto de outro órgão (folha, flor ou fruto) ou tire outra foto com melhor luz.";

  if (gemini?.variasPlantas) {
    return {
      aceite: false,
      confianca: melhor ? arred(melhor.confianca) : 0,
      nomeComum: melhor?.nomeComum ?? gemini.nomeComum,
      nomeCientifico: melhor?.nomeCientifico ?? gemini.nomeCientifico,
      geminiConcorda: false,
      motivo: "Há mais de uma planta na imagem. Centre apenas uma.",
    };
  }
  if (!melhor) {
    return {
      aceite: false,
      confianca: 0,
      nomeComum: gemini?.nomeComum || "Planta desconhecida",
      nomeCientifico: gemini?.nomeCientifico ?? "",
      geminiConcorda: false,
      motivo: `A Pl@ntNet não reconheceu uma espécie nesta fotografia. ${sugestao}`,
    };
  }

  const nomeGemini = gemini?.nomeCientifico.trim() ?? "";
  // Num género seguro agregado basta o Gemini indicar o mesmo género (qualquer espécie dele).
  const geminiConcorda =
    nomeGemini !== "" &&
    (melhor.agregadoGenero
      ? generoDe({ nomeCientifico: nomeGemini }) === generoDe(melhor)
      : mesmaEspecie(melhor.nomeCientifico, nomeGemini));
  const base = {
    nomeComum: melhor.nomeComum,
    nomeCientifico: melhor.nomeCientifico,
    geminiConcorda,
  };

  if (nomeGemini !== "" && !geminiConcorda) {
    return {
      ...base,
      aceite: false,
      confianca: arred(melhor.confianca),
      motivo: `Identificações divergentes: a Pl@ntNet indica ${melhor.nomeCientifico} e a verificação Gemini indica ${nomeGemini}. A planta permanece bloqueada. ${sugestao}`,
    };
  }

  const pPN = Math.min(1, Math.max(0, melhor.confianca / 100));
  const pG =
    geminiConcorda && gemini
      ? Math.min(TETO_GEMINI, Math.max(0, normalizarConfianca(gemini.confianca) / 100))
      : 0;
  const confianca = arred(100 * (1 - (1 - pPN) * (1 - pG)));

  if (confianca < CONFIANCA_MINIMA) {
    return {
      ...base,
      aceite: false,
      confianca,
      motivo: `Confiança combinada de ${confianca}% para ${melhor.nomeComum} (mínimo ${CONFIANCA_MINIMA}%). ${sugestao}`,
    };
  }
  return { ...base, aceite: true, confianca, motivo: null };
}
