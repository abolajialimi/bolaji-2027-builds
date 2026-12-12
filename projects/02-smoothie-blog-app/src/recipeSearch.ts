// Recipe search for the blog index. Looks at everything a reader might type: the title,
// ingredients, drink type, mood and wellness goal, plus the swaps ("oat milk", "yogurt").
// Every word typed has to match somewhere, and small typos are forgiven ("bananna",
// "ginegr"), so "green ginger" or "calm tea" narrow the list the way people expect.
import type { Recipe } from '../content/recipe-schema';

const normalize = (text: string) => text.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
// "berries" → "berry", "leaves" → "leaf", "smoothies" → "smoothie", "juices" → "juice"
const stem = (word: string) => word.length > 4 && word.endsWith('ies') ? `${word.slice(0, -3)}y` : word.length > 4 && word.endsWith('ves') ? `${word.slice(0, -3)}f` : word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word;

// Edit distance of at most one (one letter added, removed, changed, or two swapped).
function nearlySame(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1;
  if (i === a.length && i === b.length) return true;
  const restA = a.slice(i + 1), restB = b.slice(i + 1);
  return restA === restB // changed
    || a.slice(i) === b.slice(i + 1) // added
    || a.slice(i + 1) === b.slice(i) // removed
    || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2)); // swapped
}

const index = new WeakMap<Recipe, { text: string; words: string[] }>();
function searchable(recipe: Recipe) {
  let entry = index.get(recipe);
  if (!entry) {
    const text = normalize([recipe.title, recipe.deck, recipe.type, recipe.category, recipe.goal, ...recipe.ingredients.map((item) => item.name), ...recipe.swaps].join(' '));
    entry = { text: ` ${text} `, words: [...new Set(text.split(' ').map(stem))] };
    index.set(recipe, entry);
  }
  return entry;
}

export function matchesSearch(recipe: Recipe, query: string) {
  const terms = normalize(query).split(' ').filter(Boolean);
  if (!terms.length) return true;
  const { text, words } = searchable(recipe);
  return terms.every((term) => {
    const word = stem(term);
    if (text.includes(` ${term}`) || words.some((item) => item.startsWith(word) || (word.length >= 4 && item.includes(word)))) return true;
    // Typos only for longer words, so "tea" doesn't also match "pea".
    return word.length >= 5 && words.some((item) => nearlySame(item, word));
  });
}
