import React from 'react';
import { AppScreen } from '../types';
import { Sprout, RotateCcw, Sun, SunMedium } from 'lucide-react';
import { sound } from '../utils/audio';

interface HeaderProps {
  currentScreen: AppScreen;
  onReset: () => void;
  outdoorMode: boolean;
  onToggleOutdoorMode: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentScreen,
  onReset,
  outdoorMode,
  onToggleOutdoorMode
}) => {
  const steps: { screen: AppScreen; label: string; number: number }[] = [
    { screen: 'SCANNER', label: 'Scanner', number: 1 },
    { screen: 'SAFETY_CHECK', label: 'Segurança', number: 2 },
    { screen: 'PANTRY', label: 'Despensa', number: 3 },
    { screen: 'RECIPE_CHAT', label: 'Receita & Chef', number: 4 }
  ];

  const currentStepIndex = steps.findIndex(s => s.screen === currentScreen);

  return (
    <header className="sticky top-0 z-30 w-full border-b border-emerald-950/10 bg-white/95 backdrop-blur-md shadow-xs transition-colors">
      <div className="max-w-4xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
        {/* Brand Zone */}
        <div 
          onClick={() => {
            sound.playTap();
            onReset();
          }}
          className="flex items-center gap-2 cursor-pointer group"
          title="Voltar ao início"
        >
          <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white shadow-xs group-hover:bg-emerald-700 transition-colors">
            <Sprout className="w-5 h-5" />
          </div>
          <div>
            <span className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
              GreenChef
              <span className="text-[10px] font-semibold tracking-wide uppercase px-1.5 py-0.5 rounded-sm bg-emerald-50 text-emerald-800 border border-emerald-200/60">
                MVP
              </span>
            </span>
            <p className="text-[11px] text-slate-700 font-medium hidden sm:block">
              Da Natureza para o Prato
            </p>
          </div>
        </div>

        {/* Step Indicator (Minimal text & dots) */}
        <nav aria-label="Progresso da aplicação" className="order-3 flex w-full items-center justify-center gap-1.5 sm:order-none sm:w-auto">
          {steps.map((step, idx) => {
            const isActive = step.screen === currentScreen;
            const isCompleted = idx < currentStepIndex;

            return (
              <div key={step.screen} className="flex items-center">
                <div
                  className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-emerald-600 text-white font-semibold shadow-xs'
                      : isCompleted
                      ? 'text-emerald-800 bg-emerald-50 font-medium'
                      : 'text-slate-600 hidden sm:flex'
                  }`}
                >
                  <span className="text-[10px] opacity-90">{step.number}.</span>
                  <span className={`${isActive ? 'inline' : 'hidden md:inline'}`}>{step.label}</span>
                </div>
                {idx < steps.length - 1 && (
                  <div
                    className={`w-2 h-0.5 mx-0.5 rounded-full hidden sm:block ${
                      idx < currentStepIndex ? 'bg-emerald-600' : 'bg-slate-200'
                    }`}
                  />
                )}
              </div>
            );
          })}
        </nav>

        {/* Utility Actions */}
        <div className="ml-auto flex items-center gap-1.5 sm:ml-0">
          {/* Outdoor Contrast Toggle */}
          <button
            onClick={() => {
              sound.playTap();
              onToggleOutdoorMode();
            }}
            title={outdoorMode ? 'Desativar modo luz solar intensa' : 'Modo sol direto (alto contraste)'}
            aria-label="Alternar modo exterior de alto contraste"
            className={`p-2 rounded-lg text-xs font-medium transition-colors flex items-center gap-1 ${
              outdoorMode
                ? 'bg-amber-100 text-amber-900 border border-amber-300'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            {outdoorMode ? <Sun className="w-4 h-4 text-amber-600" /> : <SunMedium className="w-4 h-4" />}
            <span className="hidden lg:inline text-[11px]">
              {outdoorMode ? 'Sol Direto' : 'Exterior'}
            </span>
          </button>

          {/* Reset button */}
          <button
            onClick={() => {
              sound.playTap();
              onReset();
            }}
            title="Reiniciar fluxo e voltar ao scanner"
            className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors flex items-center gap-1"
          >
            <RotateCcw className="w-4 h-4" />
            <span className="hidden sm:inline text-xs font-medium">Reiniciar</span>
          </button>
        </div>
      </div>
    </header>
  );
};
