// Recipe shape shared by the build-time loader and the app. Browser-safe: no Node imports.

export const DRINK_TYPES = ['Smoothie', 'Juice', 'Tea'] as const;
export const WELLNESS_GOALS = ['Blood pressure support', 'Fat loss support', 'Gut health', 'Muscle building', 'Energy', 'Skin', 'Calm mind'] as const;

export type DrinkType = (typeof DRINK_TYPES)[number];
export type WellnessGoal = (typeof WELLNESS_GOALS)[number];
export type Ingredient = { amount: number; unit: string; name: string };

export type Recipe = {
  id: string;
  title: string;
  deck: string;
  type: DrinkType;
  category: string;
  goal: WellnessGoal;
  time: number;
  servings: number;
  calories: string;
  frequency: string;
  image: string;
  imageAlt: string;
  draft: boolean;
  story: string[];
  ingredientNotes: string[];
  bodyConnection: string;
  ingredients: Ingredient[];
  steps: string[];
  swaps: string[];
  qualityNotes: string;
  caution: string;
};

// 0.5 → "½", 1.25 → "1¼". Amounts are rounded to the nearest quarter.
export function amountText(amount: number) {
  const rounded = Math.round(amount * 4) / 4;
  const whole = Math.floor(rounded);
  const fraction = rounded - whole;
  const fractionText = fraction === 0.25 ? '¼' : fraction === 0.5 ? '½' : fraction === 0.75 ? '¾' : '';
  if (fractionText) return whole ? `${whole}${fractionText}` : fractionText;
  return String(rounded);
}

export function recipePath(id: string) {
  return `/blog/${id}`;
}
