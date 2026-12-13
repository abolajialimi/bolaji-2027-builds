// Reads the recipe Markdown files in content/recipes at build time.
// Runs in Node (inside the Vite plugin), never in the browser. Any mistake in a
// recipe file stops `npm run dev` / `npm run build` with the file name and the
// problem, so a broken post can't ship.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Recipe } from './recipe-schema';
import { parseRecipe, RecipeError } from './recipe-parse';

export type { Recipe } from './recipe-schema';
export { parseRecipe } from './recipe-parse';

// Files are shown in file-name order (01-, 02-, ...). Drafts are kept out unless includeDrafts is set.
export function loadRecipes(dir: string, includeDrafts: boolean): Recipe[] {
  const files = readdirSync(dir).filter((file) => file.endsWith('.md')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const recipes: Recipe[] = [];
  const seen = new Map<string, string>();
  const addresses = new Map<string, string>();
  for (const file of files) {
    let recipe: Recipe;
    try {
      recipe = parseRecipe(file, readFileSync(join(dir, file), 'utf8'));
    } catch (error) {
      if (error instanceof RecipeError) throw new Error(`content/recipes/${file}: ${error.message}`);
      throw error;
    }
    const clash = seen.get(recipe.id);
    if (clash) throw new Error(`content/recipes/${file}: the name "${recipe.id}" is already used by ${clash}. Each recipe needs its own name after the number.`);
    seen.set(recipe.id, file);
    // Web addresses must be unique too (a new address may not be another recipe's old one).
    for (const address of new Set([recipe.slug, recipe.id])) {
      const taken = addresses.get(address);
      if (taken) throw new Error(`content/recipes/${file}: the web address "/blog/${address}" is already used by ${taken}. Give it its own "slug".`);
      addresses.set(address, file);
    }
    if (includeDrafts || !recipe.draft) recipes.push(recipe);
  }
  return recipes;
}
