/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { AppScreen, PlantType, PlantData, RecipeData } from './types';
import { SAFE_DANDELION, TOXIC_HEMLOCK, INITIAL_RECIPE } from './data/mockData';
import { Header } from './components/Header';
import { ScannerScreen } from './components/ScannerScreen';
import { SafetyCheckScreen } from './components/SafetyCheckScreen';
import { PantryScreen } from './components/PantryScreen';
import { RecipeChatScreen } from './components/RecipeChatScreen';
import { Smartphone, Monitor } from 'lucide-react';
import { sound } from './utils/audio';

export default function GreenChefApp() {
  const [currentScreen, setCurrentScreen] = useState<AppScreen>('SCANNER');
  const [selectedPlant, setSelectedPlant] = useState<PlantData>(SAFE_DANDELION);
  const [recipe, setRecipe] = useState<RecipeData>(INITIAL_RECIPE);
  const [outdoorMode, setOutdoorMode] = useState<boolean>(false);
  const [phoneFrame, setPhoneFrame] = useState<boolean>(true);

  // Handle Plant Selection from Scanner
  const handleSelectPlant = (type: PlantType) => {
    if (type === 'SAFE_DANDELION') {
      setSelectedPlant(SAFE_DANDELION);
    } else {
      setSelectedPlant(TOXIC_HEMLOCK);
    }
    setCurrentScreen('SAFETY_CHECK');
  };

  // Switch simulation on Safety Check screen
  const handleSwitchSimulation = (toSafe: boolean) => {
    if (toSafe) {
      setSelectedPlant(SAFE_DANDELION);
    } else {
      setSelectedPlant(TOXIC_HEMLOCK);
    }
    setCurrentScreen('SAFETY_CHECK');
  };

  // Proceed from Safety Check to Pantry
  const handleProceedToPantry = () => {
    setCurrentScreen('PANTRY');
  };

  // Generate recipe from pantry ingredients
  const handleGenerateRecipe = (ingredients: string[]) => {
    // If user added specific ingredients, make sure wild dandelion is highlighted
    setRecipe(prev => ({
      ...prev,
      ingredients: [
        { id: '1', name: 'Ovos de campo', amount: '3 unidades', isWild: false },
        { id: '2', name: 'Batatas', amount: '2 médias (cortadas em rodelas)', isWild: false },
        { id: '3', name: 'Dente-de-Leão forrageado', amount: '1 molho fresco (folhas tenras)', isWild: true },
        { id: '4', name: 'Azeite virgem extra', amount: '2 colheres de sopa', isWild: false },
        ...ingredients
          .filter(i => !['ovos', 'batatas', 'azeite'].includes(i.toLowerCase()))
          .map((item, idx) => ({
            id: `custom-${idx}`,
            name: item,
            amount: 'A gosto',
            isWild: false
          }))
      ]
    }));
    setCurrentScreen('RECIPE_CHAT');
  };

  // Full reset back to start
  const handleReset = () => {
    sound.playTap();
    setCurrentScreen('SCANNER');
    setSelectedPlant(SAFE_DANDELION);
    setRecipe(INITIAL_RECIPE);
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

            {currentScreen === 'RECIPE_CHAT' && (
              <RecipeChatScreen
                recipe={recipe}
                onUpdateRecipe={setRecipe}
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
