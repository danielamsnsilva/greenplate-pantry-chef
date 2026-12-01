import { getRequest } from "@tanstack/react-start/server";
import { ipDosCabecalhos, origemAuditoria, type OrigemAuditoria } from "@/greenchef/sessao";

/** Sessões do modo experimental são utilizadores anónimos do Supabase (claim is_anonymous no JWT). */
export function eSessaoAnonima(claims: unknown): boolean {
  return !!(
    claims &&
    typeof claims === "object" &&
    (claims as { is_anonymous?: unknown }).is_anonymous === true
  );
}

/** Quem fez o pedido, para o registo de auditoria: tipo de sessão, ID do utilizador (ou do trial) e IP truncado. */
export function origemDoPedido(userId: string, claims: unknown): OrigemAuditoria {
  const h = getRequest()?.headers;
  return origemAuditoria({
    userId,
    anonimo: eSessaoAnonima(claims),
    ip: h ? ipDosCabecalhos(h) : null,
    userAgent: h?.get("user-agent") ?? null,
  });
}
