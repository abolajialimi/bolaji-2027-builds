// Reads the recipe Markdown files in content/recipes at build time.
// Runs in Node (inside the Vite plugin), never in the browser. Any mistake in a
// recipe file stops `npm run dev` / `npm run build` with the file name and the
// problem, so a broken post can't ship.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { DRINK_TYPES, WELLNESS_GOALS, type DrinkType, type Recipe, type WellnessGoal } from './recipe-schema';

export type { Recipe } from './recipe-schema';

const FILE_NAME = /^(\d+)-([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/;

const SECTIONS = {
  'The story': 'story',
  'Why these ingredients': 'ingredientNotes',
  'The body connection': 'bodyConnection',
  'Ingredients': 'ingredients',
  'Method': 'steps',
  'Make it yours': 'swaps',
  'Quality notes': 'qualityNotes',
  'A gentle caution': 'caution',
} as const;

const FRACTIONS: Record<string, number> = { '¼': 0.25, '½': 0.5, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };

class RecipeError extends Error {}

function fail(message: string): never {
  throw new RecipeError(message);
}

// "**Beetroot** — ..." reads fine in the file; show it as plain text on the page.
function plain(text: string) {
  return text.replace(/\*\*(.+?)\*\*/g, '$1').trim();
}

function parseAmount(raw: string): number {
  const text = raw.trim();
  // 1, 0.5, 1/2, 1 1/2, ½, 1½
  let match = text.match(/^(\d+(?:\.\d+)?)$/);
  if (match) return Number(match[1]);
  match = text.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/);
  if (match && Number(match[3]) !== 0) return Number(match[1] || 0) + Number(match[2]) / Number(match[3]);
  match = text.match(/^(\d*)([¼½¾⅓⅔])$/);
  if (match) return Number(match[1] || 0) + FRACTIONS[match[2]];
  fail(`"${raw}" is not an amount. Use a number like 1, 0.5, 1/2, 1 1/2 or ½.`);
}

function parseFrontmatter(block: string) {
  const fields: Record<string, string> = {};
  for (const line of block.split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const colon = line.indexOf(':');
    if (colon < 1) fail(`Header line "${line}" should look like "key: value".`);
    const key = line.slice(0, colon).trim();
    if (key in fields) fail(`"${key}" appears twice in the header.`);
    fields[key] = line.slice(colon + 1).trim();
  }
  return fields;
}

function listItems(lines: string[], heading: string, marker: RegExp) {
  const items: string[] = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    const match = line.match(marker);
    if (match) items.push(match[1].trim());
    else if (/^\s+\S/.test(line) && items.length) items[items.length - 1] += ` ${line.trim()}`; // wrapped line
    else fail(`In "## ${heading}", every line should be a list item. Found: "${line}"`);
  }
  return items.map(plain);
}

function paragraphs(lines: string[]) {
  return lines.join('\n').split(/\n\s*\n/).map((p) => plain(p.replace(/\s*\n\s*/g, ' '))).filter(Boolean);
}

export function parseRecipe(fileName: string, source: string): Recipe {
  const name = fileName.match(FILE_NAME);
  if (!name) fail('File names should look like "21-beet-power.md": a number, a dash, then lowercase words joined by dashes.');
  const text = source.replace(/\r\n/g, '\n');
  const front = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!front) fail('The file must start with a header between two "---" lines.');
  const fields = parseFrontmatter(front[1]);

  const known = ['title', 'deck', 'type', 'mood', 'goal', 'time', 'servings', 'calories', 'frequency', 'image', 'imageAlt', 'draft'];
  for (const key of Object.keys(fields)) if (!known.includes(key)) fail(`Unknown header field "${key}". Allowed: ${known.join(', ')}.`);
  const required = (key: string) => fields[key] || fail(`Header is missing "${key}".`);
  const wholeNumber = (key: string) => {
    const value = Number(required(key));
    if (!Number.isInteger(value) || value < 1) fail(`"${key}" should be a whole number, got "${fields[key]}".`);
    return value;
  };

  const type = required('type');
  if (!(DRINK_TYPES as readonly string[]).includes(type)) fail(`"type" must be one of: ${DRINK_TYPES.join(', ')}. Got "${type}".`);
  const goal = required('goal');
  if (!(WELLNESS_GOALS as readonly string[]).includes(goal)) fail(`"goal" must be one of: ${WELLNESS_GOALS.join(', ')}. Got "${goal}".`);
  const draft = fields.draft ?? 'false';
  if (draft !== 'true' && draft !== 'false') fail(`"draft" should be true or false, got "${draft}".`);

  // Split the body on "## Heading" lines.
  const sections = new Map<string, string[]>();
  let current: string | null = null;
  for (const line of text.slice(front[0].length).split('\n')) {
    const heading = line.match(/^##\s+(.+?)\s*$/);
    if (heading) {
      current = heading[1];
      if (!(current in SECTIONS)) fail(`Unknown section "## ${current}". Sections are: ${Object.keys(SECTIONS).map((s) => `## ${s}`).join(', ')}.`);
      if (sections.has(current)) fail(`"## ${current}" appears twice.`);
      sections.set(current, []);
    } else if (current) sections.get(current)!.push(line);
    else if (line.trim()) fail(`Text before the first "##" section: "${line}"`);
  }
  const section = (heading: keyof typeof SECTIONS) => sections.get(heading) || fail(`Missing section "## ${heading}".`);
  const nonEmpty = <T,>(heading: string, value: T[]) => (value.length ? value : fail(`"## ${heading}" is empty.`));
  const oneBlock = (heading: keyof typeof SECTIONS) => nonEmpty(heading, paragraphs(section(heading))).join(' ');

  const ingredients = nonEmpty('Ingredients', listItems(section('Ingredients'), 'Ingredients', /^-\s+(.*)$/)).map((item) => {
    const parts = item.split('|').map((part) => part.trim());
    if (parts.length !== 3 || !parts[1] || !parts[2]) fail(`Ingredient "${item}" should be "amount | unit | name", e.g. "1 | cup | frozen peaches".`);
    return { amount: parseAmount(parts[0]), unit: parts[1], name: parts[2] };
  });

  return {
    id: name[2],
    title: required('title'),
    deck: required('deck'),
    type: type as DrinkType,
    category: required('mood'),
    goal: goal as WellnessGoal,
    time: wholeNumber('time'),
    servings: wholeNumber('servings'),
    calories: required('calories'),
    frequency: required('frequency'),
    image: required('image'),
    imageAlt: required('imageAlt'),
    draft: draft === 'true',
    story: nonEmpty('The story', paragraphs(section('The story'))),
    ingredientNotes: nonEmpty('Why these ingredients', listItems(section('Why these ingredients'), 'Why these ingredients', /^-\s+(.*)$/)),
    bodyConnection: oneBlock('The body connection'),
    ingredients,
    steps: nonEmpty('Method', listItems(section('Method'), 'Method', /^\d+\.\s+(.*)$/)),
    swaps: nonEmpty('Make it yours', listItems(section('Make it yours'), 'Make it yours', /^-\s+(.*)$/)),
    qualityNotes: oneBlock('Quality notes'),
    caution: oneBlock('A gentle caution'),
  };
}

// Files are shown in file-name order (01-, 02-, ...). Drafts are kept out unless includeDrafts is set.
export function loadRecipes(dir: string, includeDrafts: boolean): Recipe[] {
  const files = readdirSync(dir).filter((file) => file.endsWith('.md')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const recipes: Recipe[] = [];
  const seen = new Map<string, string>();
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
    if (includeDrafts || !recipe.draft) recipes.push(recipe);
  }
  return recipes;
}
