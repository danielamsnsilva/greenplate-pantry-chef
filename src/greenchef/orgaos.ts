/** Órgão da planta que cada fotografia mostra; "auto" é a fotografia principal. */
export const ORGAOS = ["auto", "leaf", "flower", "fruit", "bark"] as const;
export type Orgao = (typeof ORGAOS)[number];

export const ROTULO_ORGAO: Record<Orgao, string> = {
  auto: "fotografia principal",
  leaf: "folha",
  flower: "flor",
  fruit: "fruto",
  bark: "caule",
};
