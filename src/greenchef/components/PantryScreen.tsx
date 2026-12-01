import React, { useState, useEffect } from 'react';
import {
  Plus,
  Minus,
  X,
  ChefHat,
  Flame,
  Check,
  CookingPot
} from 'lucide-react';
import { sound } from '../utils/audio';
import { COMMON_PANTRY_STAPLES } from '../data/mockData';
import { PlantData } from '../types';
import { UNIDADES, formatarQuantidade, type Unidade } from '../quantidades';
import { obterReferenciaReceita } from '../data/receitasPorPlanta';
import { validarDespensa, tamanhoDespensa, LIMITE_DESPENSA } from '../regras';
import { Button } from '@/components/ui/button';

interface PantryScreenProps {
  plant?: PlantData;
  onGenerateRecipe: (ingredients: string[], quantidadePlanta: string) => void | Promise<void>;
  outdoorMode: boolean;
}

export const PantryScreen: React.FC<PantryScreenProps> = ({
  plant,
  onGenerateRecipe,
  outdoorMode
}) => {
  const referencia = plant && !plant.isToxic ? obterReferenciaReceita(plant.scientificName) : null;
  const [ingredients, setIngredients] = useState<string[]>(() => [...(referencia?.despensa ?? ['Azeite'])]);
  const [customInput, setCustomInput] = useState('');
  const [erroDespensa, setErroDespensa] = useState<string | null>(null);
  const [quantidade, setQuantidade] = useState(1);
  const [unidade, setUnidade] = useState<Unidade>('molho');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStep, setGenerationStep] = useState(0);
  const [progress, setProgress] = useState(0);

  const plantName = plant?.name || 'Dente-de-Leão';
  const thermalWarning = plant ? plant.thermalWarning?.trim() : 'Ferver durante 5 minutos antes de qualquer consumo alimentar.';

  const quantidadeTexto = formatarQuantidade(quantidade, unidade);

  const passosGeracao = [
    `A associar os mantimentos ao ${plantName}...`,
    ...(thermalWarning ? [`A integrar o tratamento térmico obrigatório do ${plantName}...`] : []),
    'A harmonizar os ingredientes da sua despensa...',
    'A calibrar passos da receita e tempos de confeção...',
    'A rever as regras de segurança da receita...',
  ];

  // Status messages cycle and progress eases forward while the real AI
  // generation request is pending; the overlay only closes when it resolves.
  useEffect(() => {
    if (!isGenerating) return;
    const interval = setInterval(() => {
      setGenerationStep(prev => (prev + 1) % passosGeracao.length);
      setProgress(prev => Math.min(prev + 3 + Math.random() * 5, 92));
    }, 2200);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGenerating]);

  const ajustarQuantidade = (delta: number) => {
    sound.playTap();
    const passo = unidade === 'g' ? 10 : 1;
    setQuantidade(prev => Math.min(Math.max(prev + delta * passo, passo), 990));
  };

  const handleMudarUnidade = (nova: Unidade) => {
    sound.playTap();
    setUnidade(nova);
    if (nova === 'g' && quantidade < 10) setQuantidade(50);
    if (nova !== 'g' && quantidade > 20) setQuantidade(1);
  };

  const handleAddCustom = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = customInput.trim();
    if (!trimmed) return;
    if (adicionarIngrediente(trimmed)) setCustomInput('');
  };

  // DC-02: higieniza e só aceita se a lista continuar dentro dos 150 caracteres e sem instruções.
  const adicionarIngrediente = (item: string) => {
    const v = validarDespensa([...ingredients, item]);
    if (!v.valido) {
      setErroDespensa(v.motivo);
      return false;
    }
    sound.playTap();
    setErroDespensa(null);
    setIngredients(v.ingredientes);
    return true;
  };

  const handleToggleStaple = (item: string) => {
    if (ingredients.includes(item)) {
      handleRemoveIngredient(item);
    } else {
      adicionarIngrediente(item);
    }
  };

  const handleRemoveIngredient = (item: string) => {
    sound.playTap();
    setErroDespensa(null);
    setIngredients(ingredients.filter(i => i !== item));
  };

  const caracteresDespensa = tamanhoDespensa(ingredients);
  const infusaoBase = ingredients.length === 0;

  const handleStartGeneration = async () => {
    sound.playTap();
    setIsGenerating(true);
    setGenerationStep(0);
    setProgress(8);
    try {
      await onGenerateRecipe(ingredients, quantidadeTexto);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto flex flex-col flex-1 pb-6 px-3 sm:px-4 animate-in fade-in duration-200">
      {/* 1. Top Section - Matching Screen 1 & 2 Aesthetic */}
      <div className="mb-3 px-1">
        <span className="text-[10px] sm:text-[11px] font-bold tracking-widest text-emerald-800 uppercase block mb-1">
          DESPENSA & RECEITA
        </span>
        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-tight">
          O que tem na despensa?
        </h2>
        <p className="text-xs text-slate-500 mt-1 leading-relaxed">
          Adicione os ingredientes disponíveis em casa para criar a receita.
        </p>
      </div>

      {/* 2. Foraged Plant Card & Correctly Positioned Cooking Alert */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs mb-4">
        {/* Plant identification summary */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Check className="w-4 h-4 stroke-[2.5]" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-bold text-slate-900 block leading-tight truncate">
                {plantName} forrageado
              </span>
              <span className="text-[11px] text-emerald-700 font-medium">
                Espécie validada para culinária
              </span>
            </div>
          </div>

          {/* Harvested quantity selector (value + unit) */}
          <div className="flex items-center gap-1 shrink-0" aria-label="Quantidade colhida">
            <Button
              type="button"
              variant="secondary"
              size="icon"
              onClick={() => ajustarQuantidade(-1)}
              aria-label="Diminuir quantidade"
              className="size-8 shrink-0 rounded-md"
            >
              <Minus className="w-3 h-3" />
            </Button>
            <span className="text-xs font-bold text-slate-900 min-w-7 text-center tabular-nums">
              {quantidade}
            </span>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              onClick={() => ajustarQuantidade(1)}
              aria-label="Aumentar quantidade"
              className="size-8 shrink-0 rounded-md"
            >
              <Plus className="w-3 h-3" />
            </Button>
            <select
              value={unidade}
              onChange={(e) => handleMudarUnidade(e.target.value as Unidade)}
              aria-label="Unidade da quantidade colhida"
              className="h-8 rounded-md border border-input bg-secondary px-1 text-xs font-semibold text-secondary-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              {UNIDADES.map(u => (
                <option key={u.valor} value={u.valor}>{u.rotulo}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Correctly Positioned Thermal Alert */}
        {thermalWarning && (
        <div className="mt-3 p-3 rounded-xl bg-amber-50/90 border border-amber-200/70 text-amber-950">
          <div className="flex items-start gap-2.5">
            <div className="w-6 h-6 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0 mt-0.5">
              <Flame className="w-3.5 h-3.5" />
            </div>
            <div className="flex-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-900 block">
                Alerta Específico de Confeção
              </span>
              <p className="text-xs font-bold text-amber-950 mt-0.5 leading-snug">
                &quot;{thermalWarning}&quot;
              </p>
              <p className="text-[11px] text-amber-800/90 mt-1 leading-tight">
                A preparação gerada começará obrigatoriamente por este tratamento térmico.
              </p>
            </div>
          </div>
        </div>
        )}
      </div>

      {/* 3. Pantry Ingredients Input & Selection */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs mb-4 flex-1">
        {/* Input to add custom ingredients */}
        <form onSubmit={handleAddCustom} className="flex gap-2 mb-4">
          <input
            id="pantry-input"
            type="text"
            value={customInput}
            onChange={(e) => { setCustomInput(e.target.value); setErroDespensa(null); }}
            maxLength={80}
            aria-invalid={!!erroDespensa}
            aria-describedby="pantry-limite"
            placeholder="Adicionar ingrediente (ex: alho, queijo)..."
            className="flex-1 py-2.5 px-3.5 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-slate-50/60 focus:bg-white transition-all text-slate-900 placeholder:text-slate-400"
          />
          <button
            type="submit"
            disabled={!customInput.trim()}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-black disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold flex items-center gap-1 active:scale-95 transition-all shrink-0 cursor-pointer disabled:cursor-not-allowed"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Adicionar</span>
          </button>
        </form>
        <div id="pantry-limite" className="-mt-2 mb-3 px-1 flex items-start justify-between gap-3 text-[11px]">
          <span role="alert" className="text-red-700 font-medium">{erroDespensa}</span>
          <span className={`shrink-0 tabular-nums ${caracteresDespensa > LIMITE_DESPENSA - 20 ? 'text-amber-700 font-semibold' : 'text-slate-400'}`}>
            {caracteresDespensa}/{LIMITE_DESPENSA} caracteres
          </span>
        </div>

        {/* Selected Ingredients List */}
        <div className="mb-4">
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block mb-2">
            Ingredientes Selecionados ({ingredients.length})
          </span>

          <div className="flex flex-wrap gap-2">
            {ingredients.map((item) => (
              <span
                key={item}
                className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-xl bg-slate-100 text-slate-800 border border-slate-200/80 text-xs font-medium"
              >
                <span>{item}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveIngredient(item)}
                  aria-label={`Remover ${item}`}
                  className="w-4 h-4 rounded-full bg-slate-200/80 hover:bg-red-500 hover:text-white text-slate-600 flex items-center justify-center transition-colors"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </span>
            ))}

            {ingredients.length === 0 && (
              <span className="text-xs text-slate-400 italic">
                Nenhum ingrediente adicionado: será gerada a infusão base, só com a planta e água.
              </span>
            )}
          </div>
        </div>

        {/* Quick Staples Suggestions */}
        <div className="pt-3 border-t border-slate-100">
          <span className="text-xs font-medium text-slate-500 block mb-2">
            Sugestões frequentes:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {COMMON_PANTRY_STAPLES.map((staple) => {
              const isSelected = ingredients.includes(staple);
              return (
                <button
                  key={staple}
                  type="button"
                  onClick={() => handleToggleStaple(staple)}
                  className={`py-1 px-2.5 rounded-lg text-xs transition-all ${
                    isSelected
                      ? 'bg-emerald-600 text-white font-medium shadow-2xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  {isSelected ? `✓ ${staple}` : `+ ${staple}`}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4. Action Button - Matching Screen 2 Style */}
      <div className="mt-auto flex flex-col items-center">
        <button
          onClick={handleStartGeneration}
          disabled={isGenerating}
          aria-disabled={isGenerating}
          className={`w-full h-13 rounded-2xl font-bold text-sm flex items-center justify-center gap-2.5 shadow-sm active:scale-98 transition-all ${
            outdoorMode
              ? 'bg-emerald-800 text-white'
              : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-700/20'
          }`}
        >
          <ChefHat className="w-5 h-5 text-white" />
          <span>{infusaoBase ? 'Gerar infusão base' : 'Gerar receita com estes ingredientes'}</span>
        </button>

        <p className="mt-2 text-center text-xs text-slate-500">
          A receita cumprirá a regra térmica específica da planta.
        </p>
      </div>

      {/* 5. Loading Overlay - visible during the real AI generation */}
      {isGenerating && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-white text-center">
          <div className="relative w-20 h-20 mb-5 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full border-2 border-emerald-500/30 animate-ping" />
            <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/40 flex items-center justify-center">
              <CookingPot className="w-8 h-8 text-emerald-400 animate-bounce" />
            </div>
          </div>

          <h3 className="text-base font-bold mb-1 tracking-tight">
            O Chef Botânico está a criar a sua receita...
          </h3>
          <p key={generationStep} className="text-xs text-slate-300 mb-5 max-w-xs min-h-8 animate-in fade-in duration-300">
            {passosGeracao[generationStep]}
          </p>

          <div className="w-full max-w-xs bg-slate-800 rounded-full h-2 overflow-hidden border border-slate-700">
            <div
              className="bg-emerald-500 h-full rounded-full transition-all duration-700 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>

          {thermalWarning && (
            <p className="mt-5 text-[11px] text-amber-300/90 max-w-xs leading-snug">
              Regra de segurança em vigor: {thermalWarning}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
