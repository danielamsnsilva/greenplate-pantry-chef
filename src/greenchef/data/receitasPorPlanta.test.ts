import { describe, expect, it } from 'vitest';
import { obterReferenciaReceita, escolherImagemReceita } from './receitasPorPlanta';

describe('receitas reais por espécie', () => {
  it('associa dente-de-leão ao salteado e à respetiva fonte, não a uma omelete', () => {
    const r = obterReferenciaReceita('Taraxacum officinale');
    expect(r?.id).toBe('dente-de-leao-salteado');
    expect(r?.fonte.url).toBe('https://www.foodnetwork.com/recipes/sauteed-dandelion-greens-1963330');
    expect(r?.despensa).toEqual(['Alho', 'Azeite']);
  });
  it('associa urtiga à sua própria sopa', () => {
    expect(obterReferenciaReceita('Urtica dioica L.')?.id).toBe('urtiga-sopa');
  });
  it('associa beldroegas à sopa alentejana', () => {
    expect(obterReferenciaReceita('Portulaca oleracea')?.id).toBe('beldroegas-sopa-alentejana');
  });
  it('não atribui receitas de outra espécie a plantas tóxicas ou sem referência', () => {
    expect(obterReferenciaReceita('Conium maculatum')).toBeNull();
    expect(obterReferenciaReceita('Urtica urens')).toBeNull();
    expect(obterReferenciaReceita('Planta desconhecida')).toBeNull();
  });
  it('usa a fotografia do utilizador em vez de uma imagem genérica de omelete', () => {
    expect(escolherImagemReceita('foto-capturada.jpg', 'planta.jpg')).toBe('foto-capturada.jpg');
    expect(escolherImagemReceita(undefined, 'planta.jpg')).toBe('planta.jpg');
  });
});