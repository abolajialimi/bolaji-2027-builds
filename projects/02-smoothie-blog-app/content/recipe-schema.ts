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
  // Search: the phrase readers type ("peach ginger smoothie") and the web address it lives at.
  keyword?: string;
  slug: string;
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

// Where the recipes live. Was /blog until Dec 2026: "recipes" is a word people search for.
// Old /blog addresses redirect (content/recipe-pages.ts redirectsFile).
export const RECIPES_PATH = '/recipes';
export const OLD_RECIPES_PATH = '/blog';

export function recipePath(recipe: { id: string; slug?: string }) {
  return `${RECIPES_PATH}/${recipe.slug || recipe.id}`;
}

export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// How an ingredient reads: "1 cup baby spinach", "2 cups oat milk", "½ banana".
// "whole" is dropped (it's implied), and units take a plural above one.
const PLURAL_UNITS: Record<string, string> = {
  cup: 'cups', teaspoon: 'teaspoons', tablespoon: 'tablespoons', slice: 'slices', strip: 'strips',
  stalk: 'stalks', piece: 'pieces', handful: 'handfuls', thumb: 'thumbs', inch: 'inches', leaf: 'leaves',
};
const SINGULAR_UNITS = Object.fromEntries(Object.entries(PLURAL_UNITS).map(([one, many]) => [many, one]));

export function ingredientParts(item: Ingredient, scale = 1) {
  const amount = item.amount * scale;
  const unit = item.unit.trim().toLowerCase();
  const singular = SINGULAR_UNITS[unit] || unit;
  const shownUnit = singular === 'whole' ? '' : Math.round(amount * 4) / 4 > 1 ? PLURAL_UNITS[singular] || unit : singular;
  return { quantity: [amountText(amount), shownUnit].filter(Boolean).join(' '), name: item.name };
}

export function ingredientText(item: Ingredient, scale = 1) {
  const { quantity, name } = ingredientParts(item, scale);
  return `${quantity} ${name}`;
}
