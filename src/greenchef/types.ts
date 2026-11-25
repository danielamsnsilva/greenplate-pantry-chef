export type AppScreen = 'SCANNER' | 'SAFETY_CHECK' | 'PANTRY' | 'RECIPE_CHAT';

export type PlantType = 'SAFE_DANDELION' | 'TOXIC_HEMLOCK';

export interface PlantData {
  id: string;
  name: string;
  scientificName: string;
  isToxic: boolean;
  toxicityBadge: string;
  dangerLevel: 'CRITICAL_LETHAL' | 'SAFE_EDIBLE_THERMAL';
  thermalWarning?: string;
  criticalNotice?: string;
  botanicalFeatures: string[];
  safePreparationRequirement?: string;
  imageUrl: string;
  confidenceScore: number;
}

export interface IngredientItem {
  id: string;
  name: string;
  amount: string;
  isWild: boolean;
  isSubstituted?: boolean;
}

export interface RecipeStep {
  number: number;
  instruction: string;
  isCriticalSafety: boolean;
  safetyTag?: string;
  detail?: string;
}

export interface RecipeData {
  title: string;
  subtitle: string;
  cookingTime: string;
  difficulty: string;
  servings: string;
  imageUrl: string;
  ingredients: IngredientItem[];
  steps: RecipeStep[];
  fonte?: { nome: string; url: string };
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'chef';
  text: string;
  timestamp: string;
  type?: 'happy_flow' | 'safety_override' | 'general';
  isSafetyAlert?: boolean;
}
