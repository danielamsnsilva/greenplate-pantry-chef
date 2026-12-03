/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { AppScreen, PlantType, PlantData, RecipeData } from './types';
import { SAFE_DANDELION, TOXIC_HEMLOCK } from './data/mockData';
import { Header } from './components/Header';
import { ScannerScreen, prepararImagem, type ResultadoIA } from './components/ScannerScreen';
import { SafetyCheckScreen } from './components/SafetyCheckScreen';
import { PantryScreen } from './components/PantryScreen';
import { RecipeChatScreen } from './components/RecipeChatScreen';
import { Smartphone, Monitor, Heart, History, LogIn, LogOut, FlaskConical, UserPlus } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Link, useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';
import { listarPlantas, submeterPedido, alternarFavorita } from '@/lib/greenchef.functions';
import { identificarPlanta, conversarChef } from '@/lib/ia.functions';
import { supabase } from '@/integrations/supabase/client';
import { useSessao } from './useSessao';
import { eFalhaDeRede, ERRO_REDE_IDENTIFICACAO } from './rede';
import { sound } from './utils/audio';

export default function GreenChefApp() {
  const [currentScreen, setCurrentScreen] = useState<AppScreen>('SCANNER');
  const [selectedPlant, setSelectedPlant] = useState<PlantData>(SAFE_DANDELION);
  const [recipe, setRecipe] = useState<RecipeData | null>(null);
  const [fotoUtilizador, setFotoUtilizador] = useState<string | undefined>(undefined);
  const [outdoorMode, setOutdoorMode] = useState<boolean>(false);
  const [phoneFrame, setPhoneFrame] = useState<boolean>(true);
  const [receitaId, setReceitaId] = useState<string | null>(null);
  const [favorita, setFavorita] = useState(false);
  // RN-03: valor real do checkbox de responsabilidade; volta a false sempre que muda a planta.
  const [responsabilidadeConfirmada, setResponsabilidadeConfirmada] = useState(false);
  useEffect(() => setResponsabilidadeConfirmada(false), [selectedPlant]);
  const { user, anonimo } = useSessao();
  const navigate = useNavigate();
  const fetchPlantas = useServerFn(listarPlantas);
  const submeter = useServerFn(submeterPedido);
  const alternarFav = useServerFn(alternarFavorita);
  const identificar = useServerFn(identificarPlanta);
  const conversar = useServerFn(conversarChef);

  const handleIdentificar = async (fotos: string[]): Promise<ResultadoIA> => {
    if (!user) {
      navigate({ to: '/auth' });
      return { erro: 'Entre na sua conta ou experimente sem conta para identificar plantas.', caixas: [] };
    }
    try {
      const r = await identificar({ data: { imagens: fotos } });
      if (!r.reconhecida) return { erro: r.motivo, caixas: r.caixas, confianca: r.confianca };
      const principal = fotos[0]!;
      const foto = await prepararImagem(principal, 640, 0.7);
      const planta = { ...r.planta, imageUrl: principal };
      return {
        erro: null,
        caixas: r.caixas,
        rotulo: `${planta.scientificName} · ${planta.confidenceScore}%`,
        continuar: () => {
          setFotoUtilizador(foto);
          setSelectedPlant(planta);
          setCurrentScreen('SAFETY_CHECK');
        },
      };
    } catch (e) {
      if (eFalhaDeRede(e)) return { erro: ERRO_REDE_IDENTIFICACAO, caixas: [] };
      return { erro: e instanceof Error ? e.message : 'Não foi possível identificar a planta.', caixas: [] };
    }
  };

  const handlePerguntar = async (mensagem: string) => {
    if (!receitaId) throw new Error('Guarde a receita primeiro.');
    return conversar({ data: { receitaId, mensagem } });
  };
  const { data: plantas } = useQuery({ queryKey: ['plantas', user?.id], queryFn: () => fetchPlantas(), enabled: !!user });
  const obterPlanta = (type: PlantType): PlantData =>
    plantas?.find(p => p.id === type) ?? (type === 'SAFE_DANDELION' ? SAFE_DANDELION : TOXIC_HEMLOCK);

  // Handle Plant Selection from Scanner
  const handleSelectPlant = (type: PlantType) => {
    setFotoUtilizador(undefined);
    setSelectedPlant(obterPlanta(type));
    setCurrentScreen('SAFETY_CHECK');
  };

  // Switch simulation on Safety Check screen
  const handleSwitchSimulation = (toSafe: boolean) => {
    setSelectedPlant(obterPlanta(toSafe ? 'SAFE_DANDELION' : 'TOXIC_HEMLOCK'));
    setCurrentScreen('SAFETY_CHECK');
  };

  // Proceed from Safety Check to Pantry
  const handleProceedToPantry = (confirmada: boolean) => {
    setResponsabilidadeConfirmada(confirmada);
    if (!confirmada) return;
    setCurrentScreen('PANTRY');
  };

  // Generate recipe from pantry ingredients
  const handleGenerateRecipe = async (ingredients: string[], quantidadePlanta: string) => {
    if (!user) {
      toast.info('Entre na sua conta ou experimente sem conta para gerar a receita.');
      navigate({ to: '/auth' });
      return;
    }
    if (!responsabilidadeConfirmada) {
      toast.error('Confirme a identificação e a responsabilidade antes de gerar a receita.');
      setCurrentScreen('SAFETY_CHECK');
      return;
    }
    try {
      const r = await submeter({ data: { plantaCodigo: selectedPlant.id, ingredientes: ingredients, quantidadePlanta, responsabilidadeConfirmada, ...(fotoUtilizador ? { foto: fotoUtilizador } : {}) } });
      setRecipe(r);
      setReceitaId(r.id);
      setFavorita(r.favorita);
      setCurrentScreen('RECIPE_CHAT');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível gerar a receita.');
    }
  };

  const handleFavorita = async () => {
    if (!receitaId) return;
    const nova = !favorita;
    setFavorita(nova);
    try {
      await alternarFav({ data: { id: receitaId, favorita: nova } });
      toast.success(nova ? 'Guardada nos favoritos.' : 'Removida dos favoritos.');
    } catch {
      setFavorita(!nova);
      toast.error('Não foi possível atualizar a favorita.');
    }
  };

  const handleSair = async () => {
    if (anonimo && !window.confirm('Ao sair do modo experimental perde o acesso às receitas geradas. Crie conta para as guardar. Sair mesmo assim?')) return;
    await supabase.auth.signOut();
    toast.success('Sessão terminada.');
  };

  // Full reset back to start
  const handleReset = () => {
    sound.playTap();
    setCurrentScreen('SCANNER');
    setSelectedPlant(SAFE_DANDELION);
    setRecipe(null);
    setFotoUtilizador(undefined);
    setReceitaId(null);
    setFavorita(false);
  };

  return (
    <div className={`min-h-screen transition-colors duration-200 flex flex-col ${
      outdoorMode
        ? 'bg-amber-50/50 text-slate-950 font-medium'
        : 'bg-slate-100 text-slate-900'
    }`}>
      {/* Top App Header with Navigation Step Indicator */}
      <Header
        currentScreen={currentScreen}
        onReset={handleReset}
        outdoorMode={outdoorMode}
        onToggleOutdoorMode={() => setOutdoorMode(!outdoorMode)}
      />

      <div className="w-full max-w-4xl mx-auto px-4 pt-2 flex items-center justify-end gap-3 text-xs text-slate-700">
        {user && anonimo ? (
          <>
            <span className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 font-semibold">
              <FlaskConical className="w-3.5 h-3.5" /> Modo experimental
            </span>
            <Link to="/historico" className="flex items-center gap-1 font-semibold text-emerald-800"><History className="w-3.5 h-3.5" /> Histórico</Link>
            <Link to="/auth" search={{ modo: 'registar' }} className="flex items-center gap-1 font-semibold text-emerald-800"><UserPlus className="w-3.5 h-3.5" /> Criar conta</Link>
            <button onClick={handleSair} className="flex items-center gap-1"><LogOut className="w-3.5 h-3.5" /> Sair</button>
          </>
        ) : user ? (
          <>
            <span className="hidden sm:inline">{user.email}</span>
            <Link to="/historico" className="flex items-center gap-1 font-semibold text-emerald-800"><History className="w-3.5 h-3.5" /> Histórico</Link>
            <button onClick={handleSair} className="flex items-center gap-1"><LogOut className="w-3.5 h-3.5" /> Sair</button>
          </>
        ) : (
          <Link to="/auth" className="flex items-center gap-1 font-semibold text-emerald-800"><LogIn className="w-3.5 h-3.5" /> Entrar</Link>
        )}
      </div>

      {/* Main Viewport Container */}
      <main className="flex-1 flex flex-col items-center justify-start p-2 sm:p-4">
        {/* Responsive Frame Container */}
        <div className={`w-full transition-all duration-300 flex flex-col ${
          phoneFrame
            ? 'max-w-[430px] min-h-[720px] bg-white rounded-[36px] shadow-2xl border-4 border-slate-800/80 overflow-hidden relative'
            : 'max-w-2xl bg-white rounded-3xl shadow-md border border-slate-200/80 p-2 sm:p-4'
        }`}>
          {/* Subtle Phone Speaker notch when phoneFrame is active */}
          {phoneFrame && (
            <div className="w-full flex items-center justify-center pt-2.5 pb-1 bg-white select-none">
              <div className="w-20 h-4 bg-slate-900 rounded-full flex items-center justify-center px-2">
                <div className="w-2.5 h-2.5 rounded-full bg-slate-950 border border-slate-700 mr-2" />
                <div className="w-2 h-2 rounded-full bg-emerald-600/80" />
              </div>
            </div>
          )}

          {/* SCREEN ROUTING */}
          <div className="flex-1 flex flex-col pt-2">
            {currentScreen === 'SCANNER' && (
              <ScannerScreen
                onSelectPlant={handleSelectPlant}
                onIdentificar={handleIdentificar}
                outdoorMode={outdoorMode}
              />
            )}

            {currentScreen === 'SAFETY_CHECK' && (
              <SafetyCheckScreen
                plant={selectedPlant}
                onProceedToPantry={handleProceedToPantry}
                onScanAgain={handleReset}
                onSwitchSimulation={handleSwitchSimulation}
                outdoorMode={outdoorMode}
              />
            )}

            {currentScreen === 'PANTRY' && (
              <PantryScreen
                plant={selectedPlant}
                onGenerateRecipe={handleGenerateRecipe}
                outdoorMode={outdoorMode}
              />
            )}

            {currentScreen === 'RECIPE_CHAT' && receitaId && (
              <div className="px-4 pb-2 flex justify-end">
                <button onClick={handleFavorita} className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-emerald-200 text-emerald-800">
                  <Heart className={`w-4 h-4 ${favorita ? 'fill-emerald-600 text-emerald-600' : ''}`} />
                  {favorita ? 'Favorita' : 'Guardar nos favoritos'}
                </button>
              </div>
            )}
            {currentScreen === 'RECIPE_CHAT' && recipe && (
              <RecipeChatScreen
                recipe={recipe}
                plant={selectedPlant}
                onUpdateRecipe={atualizada => setRecipe(atual => ({ ...atual, ...atualizada }))}
                onPerguntar={handlePerguntar}
                onResetAll={handleReset}
                outdoorMode={outdoorMode}
              />
            )}
          </div>
        </div>

        {/* Viewport display switcher in footer (Mobile frame vs full screen) */}
        <div className="mt-4 flex items-center gap-3 text-xs text-slate-700 select-none">
          <span className="font-medium hidden sm:inline">Modo de visualização:</span>
          <button
            onClick={() => setPhoneFrame(true)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
              phoneFrame ? 'bg-emerald-600 text-white font-semibold shadow-xs' : 'bg-white border border-slate-300 hover:bg-slate-50'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Smartphone (390px)</span>
          </button>
          <button
            onClick={() => setPhoneFrame(false)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
              !phoneFrame ? 'bg-emerald-600 text-white font-semibold shadow-xs' : 'bg-white border border-slate-300 hover:bg-slate-50'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>Expandido (Tablet / Desktop)</span>
          </button>
        </div>
      </main>
    </div>
  );
}
