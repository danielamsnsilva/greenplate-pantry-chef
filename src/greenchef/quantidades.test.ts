import { describe, expect, it } from 'vitest';
import { formatarQuantidade, UNIDADES } from './quantidades';

describe('quantidade colhida', () => {
  it('aceita unidade(s) e envia a quantidade com singular ou plural corretos', () => {
    expect(UNIDADES.find(u => u.valor === 'unidade')?.plural).toBe('unidades');
    expect(formatarQuantidade(1, 'unidade')).toBe('1 unidade');
    expect(formatarQuantidade(2, 'unidade')).toBe('2 unidades');
  });
});