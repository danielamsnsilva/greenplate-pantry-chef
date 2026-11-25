import { describe, expect, it } from 'vitest';
import { ajustarCaixa, normalizarCaixa, selecaoAlterada, type CaixaIA } from './caixas';

const caixa: CaixaIA = { nome: 'Planta', x0: 20, y0: 20, x1: 70, y1: 80 };
describe('seleção na fotografia', () => {
  it('permite mover sem sair da imagem nem alterar o tamanho', () => {
    expect(ajustarCaixa(caixa, 'mover', 60, -50)).toEqual({ nome: 'Planta', x0: 50, x1: 100, y0: 0, y1: 60 });
  });
  it('redimensiona os cantos sem inverter a caixa ou ficar abaixo de 10%', () => {
    expect(ajustarCaixa(caixa, 'nw', 100, 100)).toEqual({ nome: 'Planta', x0: 60, x1: 70, y0: 70, y1: 80 });
    expect(ajustarCaixa(caixa, 'se', 100, 100)).toEqual({ ...caixa, x1: 100, y1: 100 });
  });
  it('exige uma nova identificação quando a área analisada muda', () => {
    expect(selecaoAlterada([caixa], [ajustarCaixa(caixa, 'mover', 1, 0)])).toBe(true);
    expect(selecaoAlterada([caixa], [{ ...caixa }])).toBe(false);
    expect(selecaoAlterada([], [caixa])).toBe(true);
  });
  it('normaliza as caixas iniciais para os limites da fotografia', () => {
    expect(normalizarCaixa({ ...caixa, x0: 99, x1: 100, y0: -10, y1: 5 })).toEqual({ nome: 'Planta', x0: 90, x1: 100, y0: 0, y1: 10 });
  });
});