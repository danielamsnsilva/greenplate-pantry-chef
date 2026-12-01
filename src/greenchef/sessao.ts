// Regras puras de sessão: modo experimental (trial), origem para auditoria e mensagens de autenticação.

/** Receitas que uma sessão experimental (sem conta) pode gerar antes de ter de criar conta. */
export const LIMITE_RECEITAS_TRIAL = 3;

export type TipoSessao = "CONTA" | "TRIAL";

export function podeGerarReceita(
  tipo: TipoSessao,
  receitasGeradas: number,
): { permitido: true } | { permitido: false; motivo: string } {
  if (tipo === "CONTA" || receitasGeradas < LIMITE_RECEITAS_TRIAL) return { permitido: true };
  return {
    permitido: false,
    motivo: `O modo experimental permite ${LIMITE_RECEITAS_TRIAL} receitas. Crie uma conta gratuita para continuar — as receitas que já gerou ficam guardadas.`,
  };
}

/**
 * Anonimiza um IP para auditoria (minimização de dados, RGPD):
 * IPv4 perde o último octeto (/24) e IPv6 fica só com o prefixo /48.
 */
export function anonimizarIp(ip: string | null | undefined): string | null {
  if (!ip) return null;
  const limpo = ip.trim().replace(/^\[|\]$/g, "");
  const v4 = limpo.replace(/^::ffff:/i, "");
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(v4)) {
    const partes = v4.split(".");
    if (partes.some((p) => Number(p) > 255)) return null;
    return `${partes.slice(0, 3).join(".")}.0`;
  }
  if (limpo.includes(":") && /^[0-9a-f:]+$/i.test(limpo)) {
    const [inicio = ""] = limpo.split("::");
    const grupos = inicio.split(":").filter(Boolean);
    while (grupos.length < 3) grupos.push("0");
    return `${grupos.slice(0, 3).join(":")}::/48`;
  }
  return null;
}

/** IP do cliente a partir dos cabeçalhos do proxy (primeiro endereço de x-forwarded-for). */
export function ipDosCabecalhos(h: { get(nome: string): string | null }): string | null {
  const encaminhado = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return encaminhado || h.get("cf-connecting-ip") || h.get("x-real-ip") || null;
}

export type OrigemAuditoria = {
  tipoSessao: TipoSessao;
  utilizadorId: string;
  ipAnonimizado: string | null;
  userAgent: string | null;
};

export function origemAuditoria(p: {
  userId: string;
  anonimo: boolean;
  ip: string | null;
  userAgent: string | null;
}): OrigemAuditoria {
  return {
    tipoSessao: p.anonimo ? "TRIAL" : "CONTA",
    utilizadorId: p.userId,
    ipAnonimizado: anonimizarIp(p.ip),
    userAgent: p.userAgent ? p.userAgent.slice(0, 300) : null,
  };
}

const ERROS_AUTH: [RegExp, string][] = [
  [/invalid login credentials/i, "Email ou palavra-passe incorretos."],
  [/email not confirmed/i, "Ainda não confirmou o email. Veja a sua caixa de correio (e o spam)."],
  [
    /user already registered|already been registered/i,
    "Já existe uma conta com este email. Entre ou recupere a palavra-passe.",
  ],
  [
    /password should be at least|password.*(short|weak)/i,
    "A palavra-passe tem de ter pelo menos 6 caracteres.",
  ],
  [/anonymous sign-?ins? (are )?disabled/i, "O modo experimental não está disponível de momento."],
  [
    /rate limit|too many requests|security purposes/i,
    "Demasiadas tentativas. Aguarde um pouco e tente de novo.",
  ],
  [
    /unable to validate email|invalid email|email address .* is invalid/i,
    "O email indicado não é válido.",
  ],
  [
    /same password|different from the old/i,
    "A nova palavra-passe tem de ser diferente da anterior.",
  ],
  [/failed to fetch|network/i, "Sem ligação ao servidor. Verifique a internet."],
];

export function traduzirErroAuth(erro: unknown): string {
  const msg = erro instanceof Error ? erro.message : typeof erro === "string" ? erro : "";
  return (
    ERROS_AUTH.find(([re]) => re.test(msg))?.[1] ??
    "Não foi possível concluir o pedido. Tente novamente."
  );
}
