// The admin recipe editor's form, and how it turns into a recipe Markdown file and back.
// Browser-safe. The file it writes is the same format as the hand-written ones in
// content/recipes (see content/README.md), and is checked by parseRecipe before saving.

import { FILE_NAME, SECTIONS } from './recipe-parse';

export type IngredientRow = { amount: string; unit: string; name: string };

export type RecipeForm = {
  title: string; deck: string; type: string; mood: string; goal: string;
  time: string; servings: string; calories: string; frequency: string;
  image: string; imageAlt: string; keyword: string; slug: string; draft: boolean;
  story: string;            // paragraphs, a blank line between them
  ingredientNotes: string;  // one per line
  bodyConnection: string;
  ingredients: IngredientRow[];
  steps: string;            // one per line
  swaps: string;            // one per line
  qualityNotes: string;
  caution: string;
};

export const emptyRecipeForm = (): RecipeForm => ({
  title: '', deck: '', type: 'Smoothie', mood: '', goal: 'Energy', time: '5', servings: '1', calories: '', frequency: '',
  image: '', imageAlt: '', keyword: '', slug: '', draft: true,
  story: '', ingredientNotes: '', bodyConnection: '', ingredients: [{ amount: '', unit: '', name: '' }],
  steps: '', swaps: '', qualityNotes: '', caution: '',
});

type SectionKey = (typeof SECTIONS)[keyof typeof SECTIONS];
const HEADINGS = Object.fromEntries(Object.entries(SECTIONS).map(([heading, key]) => [key, heading])) as Record<SectionKey, string>;

const oneLine = (text: string) => text.replace(/\s*\n\s*/g, ' ').trim();
const lines = (text: string) => text.split('\n').map((line) => line.trim()).filter(Boolean);
const paragraphs = (text: string) => text.replace(/\r/g, '').split(/\n\s*\n/).map(oneLine).filter(Boolean);

// The Markdown file for a form. Fields are written as typed; parseRecipe says what's wrong.
export function recipeMarkdown(form: RecipeForm) {
  const header = [
    ['title', form.title], ['deck', form.deck], ['type', form.type], ['mood', form.mood], ['goal', form.goal],
    ['time', form.time], ['servings', form.servings], ['calories', form.calories], ['frequency', form.frequency],
    ['image', form.image], ['imageAlt', form.imageAlt],
    ...(form.keyword.trim() ? [['keyword', form.keyword]] : []), ...(form.slug.trim() ? [['slug', form.slug]] : []), ...(form.draft ? [['draft', 'true']] : []),
  ].map(([key, value]) => `${key}: ${oneLine(value)}`);
  const section = (key: SectionKey, body: string[]) => `## ${HEADINGS[key]}\n\n${body.join('\n')}`;
  const body = [
    section('story', [paragraphs(form.story).join('\n\n')]),
    section('ingredientNotes', lines(form.ingredientNotes).map((line) => `- ${line}`)),
    section('bodyConnection', [paragraphs(form.bodyConnection).join('\n\n')]),
    section('ingredients', form.ingredients.filter((row) => row.amount.trim() || row.unit.trim() || row.name.trim()).map((row) => `- ${oneLine(row.amount)} | ${oneLine(row.unit)} | ${oneLine(row.name).replace(/\|/g, '/')}`)),
    section('steps', lines(form.steps).map((line, index) => `${index + 1}. ${line}`)),
    section('swaps', lines(form.swaps).map((line) => `- ${line}`)),
    section('qualityNotes', [paragraphs(form.qualityNotes).join('\n\n')]),
    section('caution', [paragraphs(form.caution).join('\n\n')]),
  ];
  return `---\n${header.join('\n')}\n---\n\n${body.join('\n\n')}\n`;
}

// A recipe file back into the form. Lenient: whatever it can't read is left empty, and the
// check before saving says what's missing.
export function recipeFormFrom(source: string): RecipeForm {
  const form = emptyRecipeForm();
  const text = source.replace(/\r\n/g, '\n');
  const front = text.match(/^---\n([\s\S]*?)\n---\n/);
  const fields: Record<string, string> = {};
  for (const line of (front?.[1] || '').split('\n')) {
    const colon = line.indexOf(':');
    if (colon > 0) fields[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
  }
  for (const key of ['title', 'deck', 'type', 'mood', 'goal', 'time', 'servings', 'calories', 'frequency', 'image', 'imageAlt', 'keyword', 'slug'] as const) form[key] = fields[key] ?? '';
  form.draft = fields.draft === 'true';

  const sections = new Map<string, string[]>();
  let current: string | null = null;
  for (const line of text.slice(front?.[0].length || 0).split('\n')) {
    const heading = line.match(/^##\s+(.+?)\s*$/);
    if (heading) { current = heading[1]; sections.set(current, []); } else if (current) sections.get(current)!.push(line);
  }
  const raw = (key: SectionKey) => sections.get(HEADINGS[key]) || [];
  const items = (key: SectionKey, marker: RegExp) => {
    const list: string[] = [];
    for (const line of raw(key)) {
      const match = line.match(marker);
      if (match) list.push(match[1].trim());
      else if (line.trim() && list.length) list[list.length - 1] += ` ${line.trim()}`;
    }
    return list;
  };
  const prose = (key: SectionKey) => raw(key).join('\n').trim().split(/\n\s*\n/).map(oneLine).filter(Boolean).join('\n\n');
  form.story = prose('story');
  form.ingredientNotes = items('ingredientNotes', /^-\s+(.*)$/).join('\n');
  form.bodyConnection = prose('bodyConnection');
  const rows = items('ingredients', /^-\s+(.*)$/).map((item) => {
    const [amount = '', unit = '', ...name] = item.split('|').map((part) => part.trim());
    return { amount, unit, name: name.join(' / ') };
  });
  form.ingredients = rows.length ? rows : form.ingredients;
  form.steps = items('steps', /^\d+\.\s+(.*)$/).join('\n');
  form.swaps = items('swaps', /^-\s+(.*)$/).join('\n');
  form.qualityNotes = prose('qualityNotes');
  form.caution = prose('caution');
  return form;
}

// A file name for a new recipe: the next number, then the title in lowercase words.
// "Peach & ginger smoothie!" → "peach-and-ginger-smoothie". typing: keep a dash at the end while someone types.
export function slugFrom(text: string, typing = false) {
  const slug = text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '').slice(0, 80);
  return typing ? slug : slug.replace(/-+$/, '');
}

export function newRecipeFile(title: string, existing: string[]) {
  const slug = slugFrom(title).split('-').slice(0, 5).join('-');
  const next = Math.max(0, ...existing.map((file) => Number(file.match(FILE_NAME)?.[1] || 0))) + 1;
  const file = `${String(next).padStart(2, '0')}-${slug || 'recipe'}.md`;
  return FILE_NAME.test(file) ? file : undefined;
}

// Recipe photos: a web address (https://) or a file in public/ (starting with /).
export const recipeImageOk = (image: string) => /^https:\/\/[^\s"'<>]+$/.test(image) || /^\/[A-Za-z0-9/_.-]+$/.test(image);
