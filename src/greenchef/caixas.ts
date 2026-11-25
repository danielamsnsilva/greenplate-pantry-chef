export type CaixaIA = { nome: string; y0: number; x0: number; y1: number; x1: number };
export type AcaoCaixa = 'mover' | 'nw' | 'ne' | 'sw' | 'se';
export const TAMANHO_MINIMO_CAIXA = 10;
const limitar = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max));

export function normalizarCaixa(c: CaixaIA): CaixaIA {
  const x0 = limitar(Math.min(c.x0, c.x1), 0, 100 - TAMANHO_MINIMO_CAIXA);
  const y0 = limitar(Math.min(c.y0, c.y1), 0, 100 - TAMANHO_MINIMO_CAIXA);
  return {
    ...c, x0, y0,
    x1: limitar(Math.max(c.x0, c.x1), x0 + TAMANHO_MINIMO_CAIXA, 100),
    y1: limitar(Math.max(c.y0, c.y1), y0 + TAMANHO_MINIMO_CAIXA, 100),
  };
}

export function ajustarCaixa(inicial: CaixaIA, acao: AcaoCaixa, dx: number, dy: number): CaixaIA {
  const c = normalizarCaixa(inicial);
  if (acao === 'mover') {
    const x = limitar(dx, -c.x0, 100 - c.x1);
    const y = limitar(dy, -c.y0, 100 - c.y1);
    return { ...c, x0: c.x0 + x, x1: c.x1 + x, y0: c.y0 + y, y1: c.y1 + y };
  }
  return {
    ...c,
    x0: acao.includes('w') ? limitar(c.x0 + dx, 0, c.x1 - TAMANHO_MINIMO_CAIXA) : c.x0,
    x1: acao.includes('e') ? limitar(c.x1 + dx, c.x0 + TAMANHO_MINIMO_CAIXA, 100) : c.x1,
    y0: acao.includes('n') ? limitar(c.y0 + dy, 0, c.y1 - TAMANHO_MINIMO_CAIXA) : c.y0,
    y1: acao.includes('s') ? limitar(c.y1 + dy, c.y0 + TAMANHO_MINIMO_CAIXA, 100) : c.y1,
  };
}

export function selecaoAlterada(original: CaixaIA[], atual: CaixaIA[]): boolean {
  return original.length !== atual.length || atual.some((c, i) => {
    const a = original[i];
    return !a || c.x0 !== a.x0 || c.x1 !== a.x1 || c.y0 !== a.y0 || c.y1 !== a.y1;
  });
}