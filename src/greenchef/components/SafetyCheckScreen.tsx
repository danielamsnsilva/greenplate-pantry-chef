import React, { useState } from 'react';
import { PlantData } from '../types';
import {
  ChefHat,
  Flame,
  Camera,
  Check,
  AlertOctagon,
  ShieldAlert,
  Lock,
  ChevronRight,
  Phone
} from 'lucide-react';
import { sound } from '../utils/audio';

/** Centro de Informação Antivenenos (INEM). */
export const CONTACTO_CIAV = '800 250 250';

interface SafetyCheckScreenProps {
  plant: PlantData;
  onProceedToPantry: (responsabilidadeConfirmada: boolean) => void;
  onScanAgain: () => void;
  onSwitchSimulation: (toSafe: boolean) => void;
  outdoorMode: boolean;
}

export const SafetyCheckScreen: React.FC<SafetyCheckScreenProps> = ({
  plant,
  onProceedToPantry,
  onScanAgain,
  onSwitchSimulation,
  outdoorMode
}) => {
  const [hasConfirmedResponsibility, setHasConfirmedResponsibility] = useState(false);

  const handleCheckboxToggle = () => {
    sound.playTap();
    setHasConfirmedResponsibility(!hasConfirmedResponsibility);
  };

  const handleProceed = () => {
    if (!hasConfirmedResponsibility) return;
    sound.playSuccess();
    onProceedToPantry(hasConfirmedResponsibility);
  };

  // ==========================================
  // CASE A: TOXIC PLANT (CA01) - TOTAL LOCKOUT
  // ==========================================
  if (plant.isToxic) {
    return (
      <div className="w-full max-w-md mx-auto flex flex-col flex-1 pb-6 px-3 sm:px-4 animate-in fade-in duration-200">
        {/* Plant Photo */}
        <div className="relative aspect-16/10 w-full rounded-3xl overflow-hidden shadow-sm border border-red-200 bg-slate-900">
          <img
            src={plant.imageUrl}
            alt={`Fotografia da planta tóxica ${plant.name}`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute top-3 left-3 bg-red-600/95 backdrop-blur-xs text-white text-[11px] font-bold px-3 py-1 rounded-full shadow-sm flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Espécie Tóxica Detectada</span>
          </div>
        </div>

        {/* Identity & Botanical Info */}
        <div className="mt-3.5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              {plant.name}
            </h2>
            <span className="text-xs font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-md border border-red-200/60">
              Não Comestível
            </span>
          </div>
          <p className="text-xs font-mono italic text-slate-500 mt-0.5">
            {plant.scientificName}
          </p>

          <p className="text-xs text-slate-600 leading-relaxed mt-2.5">
            {plant.criticalNotice}
          </p>
        </div>

        {/* Lethal Danger Warning */}
        <div className="mt-4 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-950">
          <div className="flex items-start gap-2.5">
            <div className="w-6 h-6 rounded-lg bg-red-600 text-white flex items-center justify-center shrink-0 mt-0.5">
              <AlertOctagon className="w-3.5 h-3.5" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-red-900 block">
                Perigo Tóxico Grave
              </span>
              <p className="text-xs text-red-800 mt-0.5 leading-snug">
                Esta espécie contém alcaloides perigosos. O processamento culinário está totalmente desativado para sua segurança.
              </p>
            </div>
          </div>
        </div>

        {/* Lockout Notice */}
        <div className="mt-4 p-3.5 rounded-2xl bg-slate-100 border border-slate-200 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-slate-200 text-slate-600 flex items-center justify-center shrink-0">
            <Lock className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-slate-800">Culinária Bloqueada</h4>
            <p className="text-[11px] text-slate-500">
              Descarte o espécime com luvas ou evite o manuseio.
            </p>
          </div>
        </div>

        {/* Emergency contacts (RNF-EXT-03 / RSK-06) */}
        <div className="mt-4 p-3.5 rounded-2xl bg-white border-2 border-red-600 text-red-950" role="alert">
          <div className="flex items-center gap-2">
            <Phone className="w-4 h-4 text-red-700 shrink-0" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-red-900">
              Em caso de ingestão ou contacto
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <a
              href={`tel:${CONTACTO_CIAV.replace(/\s/g, '')}`}
              className="min-h-11 rounded-xl bg-red-600 hover:bg-red-700 text-white px-2 py-2 flex flex-col items-center justify-center text-center"
            >
              <span className="text-[10px] font-semibold leading-tight">CIAV · Antivenenos</span>
              <span className="text-sm font-extrabold leading-tight">{CONTACTO_CIAV}</span>
            </a>
            <a
              href="tel:112"
              className="min-h-11 rounded-xl bg-red-50 hover:bg-red-100 border border-red-300 text-red-900 px-2 py-2 flex flex-col items-center justify-center text-center"
            >
              <span className="text-[10px] font-semibold leading-tight">Emergência</span>
              <span className="text-sm font-extrabold leading-tight">112</span>
            </a>
          </div>
          <p className="mt-2.5 text-[11px] leading-snug text-red-900">
            A identificação é feita por IA e serve apenas de apoio. Não substitui aconselhamento médico: perante sintomas, ligue de imediato.
          </p>
        </div>

        {/* Action Button: Discard & Rescan */}
        <div className="mt-auto pt-6 space-y-2">
          <button
            onClick={() => {
              sound.playTap();
              onScanAgain();
            }}
            className="w-full h-13 rounded-2xl bg-slate-900 hover:bg-black text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm active:scale-98 transition-all"
          >
            <Camera className="w-4 h-4" />
            <span>Descartar e Novo Scan</span>
          </button>

          {/* Test switcher */}
          <div className="pt-2 text-center">
            <button
              onClick={() => {
                sound.playTap();
                onSwitchSimulation(true);
              }}
              className="text-xs font-medium text-emerald-800 hover:text-emerald-950 inline-flex items-center gap-1"
            >
              <span>Simular Planta Segura (Dente-de-Leão)</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // CASE B: SAFE PLANT (WITH THERMAL REQUIREMENT)
  // ==========================================
  return (
    <div className="w-full max-w-md mx-auto flex flex-col flex-1 pb-6 px-3 sm:px-4 animate-in fade-in duration-200">
      {/* 1. Elegant Photo at the Top with Rounded Corners */}
      <div className="relative aspect-16/10 w-full rounded-3xl overflow-hidden shadow-sm border border-slate-200/80 bg-slate-900">
        <img
          src={plant.imageUrl}
          alt={`Fotografia botânica de ${plant.name}`}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <div className="absolute top-3 left-3 bg-black/45 backdrop-blur-md text-white text-[11px] font-semibold px-2.5 py-1 rounded-full shadow-xs flex items-center gap-1.5">
          <Check className="w-3.5 h-3.5 text-emerald-400" />
          <span>{plant.confidenceScore}% de certeza</span>
        </div>
      </div>

      {/* 2. Plant Identity: Name, Scientific Name & Edibility */}
      <div className="mt-3.5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            {plant.name}
          </h2>
          <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/60">
            Comestível
          </span>
        </div>
        <p className="text-xs font-mono italic text-slate-500 mt-0.5">
          {plant.scientificName}
        </p>

        {/* 3. Information about the plant below the name */}
        <p className="text-xs text-slate-600 leading-relaxed mt-2.5">
          {plant.criticalNotice}
        </p>
      </div>

      {/* 4. Safety Warnings: Clean Thermal Notice */}
      {plant.thermalWarning?.trim() && (
      <div className="mt-3.5 p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200/70 text-amber-950">
        <div className="flex items-start gap-2.5">
          <div className="w-6 h-6 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0 mt-0.5">
            <Flame className="w-3.5 h-3.5" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-900 block">
              Aviso Térmico Obrigatório
            </span>
            <p className="text-xs font-semibold text-amber-950 mt-0.5">
              &quot;{plant.thermalWarning}&quot;
            </p>
          </div>
        </div>
      </div>
      )}

      {/* 5. Field Confirmation Criteria */}
      <div className="mt-4">
        <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
          Critérios de confirmação no terreno
        </h4>
        <div className="space-y-1.5">
          {plant.botanicalFeatures.map((feat, i) => (
            <div
              key={i}
              className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-700"
            >
              <Check className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
              <span className="leading-snug">{feat}</span>
            </div>
          ))}
        </div>
      </div>

      {/* 6. Confirmation Checkbox Card (Fitted to user's prototype image) */}
      <div className="mt-5 p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
        <label
          onClick={handleCheckboxToggle}
          className="flex items-start gap-3 cursor-pointer select-none"
        >
          <div className="pt-0.5">
            <div
              className={`w-5 h-5 rounded-md border flex items-center justify-center transition-all ${
                hasConfirmedResponsibility
                  ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                  : 'bg-white border-slate-400 hover:border-slate-500'
              }`}
            >
              {hasConfirmedResponsibility && <Check className="w-3.5 h-3.5 stroke-[3]" />}
            </div>
          </div>
          <span className="text-xs sm:text-[13px] font-medium text-slate-800 leading-snug">
            Confirmo visualmente a identificação e assumo a responsabilidade
          </span>
        </label>
      </div>

      {/* 7. Action Button: "Cozinhar esta planta" with ChefHat (Fitted to user's prototype image) */}
      <div className="mt-3 flex flex-col items-center">
        <button
          onClick={handleProceed}
          disabled={!hasConfirmedResponsibility}
          aria-disabled={!hasConfirmedResponsibility}
          className={`w-full h-13 rounded-2xl font-bold text-sm flex items-center justify-center gap-2.5 transition-all shadow-xs ${
            hasConfirmedResponsibility
              ? outdoorMode
                ? 'bg-emerald-800 text-white shadow-md active:scale-98 cursor-pointer'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-700/20 active:scale-98 cursor-pointer'
              : 'bg-[#d8d5d1] text-white cursor-not-allowed'
          }`}
        >
          <ChefHat className="w-5 h-5 text-white" />
          <span>Cozinhar esta planta</span>
        </button>

        {/* 8. Subtitle matching prototype image */}
        <p className="mt-2 text-center text-xs text-slate-500">
          Confirme a identificação para continuar.
        </p>
      </div>

      {/* Subtle test / navigation options at footer */}
      <div className="mt-4 pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
        <button
          onClick={() => {
            sound.playTap();
            onScanAgain();
          }}
          className="hover:text-slate-900 flex items-center gap-1"
        >
          <Camera className="w-3.5 h-3.5" />
          <span>Novo Scan</span>
        </button>

        <button
          onClick={() => {
            sound.playTap();
            onSwitchSimulation(false);
          }}
          className="text-red-600 hover:text-red-800 flex items-center gap-1 font-medium"
        >
          <span>Simular Cicuta (Tóxica)</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

