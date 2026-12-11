// Builds the HTML <head> for each recipe page at build time, so search engines and
// link previews (iMessage, WhatsApp, Facebook, X) see the recipe's own title,
// description and photo without running any JavaScript.

import { amountText, recipePath, type Recipe } from './recipe-schema';

const SITE_NAME = 'SJT — Smoothies, Juices & Tea';

function escapeHtml(text: string) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function shorten(text: string, max = 158) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:—–-]+$/, '')}…`;
}

function absolute(url: string, siteUrl?: string) {
  if (/^https?:\/\//.test(url)) return url;
  return siteUrl ? `${siteUrl}${url.startsWith('/') ? '' : '/'}${url}` : url;
}

export function recipeDescription(recipe: Recipe) {
  return shorten(`${recipe.deck}. ${recipe.story[0]}`);
}

// schema.org Recipe data, used by Google for recipe search results.
// Calories are left out on purpose: they are unverified estimates.
function structuredData(recipe: Recipe, siteUrl?: string) {
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Recipe',
    name: recipe.title,
    description: recipeDescription(recipe),
    image: [absolute(recipe.image, siteUrl)],
    recipeCategory: recipe.type,
    keywords: [recipe.goal, recipe.category, recipe.type].join(', '),
    totalTime: `PT${recipe.time}M`,
    recipeYield: `${recipe.servings} ${recipe.servings === 1 ? 'serving' : 'servings'}`,
    recipeIngredient: recipe.ingredients.map((item) => `${amountText(item.amount)} ${item.unit} ${item.name}`),
    recipeInstructions: recipe.steps.map((step) => ({ '@type': 'HowToStep', text: step })),
  };
  if (siteUrl) data.url = `${siteUrl}${recipePath(recipe.id)}`;
  // Escape "<" so text can never close the <script> tag early.
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function recipePageHtml(template: string, recipe: Recipe, siteUrl?: string) {
  const title = `${recipe.title} — SJT`;
  const description = recipeDescription(recipe);
  const image = absolute(recipe.image, siteUrl);
  const url = siteUrl ? `${siteUrl}${recipePath(recipe.id)}` : undefined;
  const tags = [
    `<meta property="og:type" content="article" />`,
    `<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />`,
    `<meta property="og:title" content="${escapeHtml(recipe.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:image" content="${escapeHtml(image)}" />`,
    `<meta property="og:image:alt" content="${escapeHtml(recipe.imageAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    ...(url ? [`<link rel="canonical" href="${escapeHtml(url)}" />`, `<meta property="og:url" content="${escapeHtml(url)}" />`] : []),
    `<script type="application/ld+json">${structuredData(recipe, siteUrl)}</script>`,
  ];

  const titleTag = /<title>[\s\S]*?<\/title>/;
  const descriptionTag = /<meta name="description" content="[^"]*" \/>/;
  if (!titleTag.test(template) || !descriptionTag.test(template)) {
    throw new Error('index.html needs a <title> and a <meta name="description" content="..." /> tag for recipe pages to be built.');
  }
  return template
    .replace(titleTag, `<title>${escapeHtml(title)}</title>`)
    .replace(descriptionTag, `<meta name="description" content="${escapeHtml(description)}" />\n    ${tags.join('\n    ')}`);
}

export function sitemapXml(recipes: Recipe[], siteUrl: string) {
  const paths = ['/blog', '/nearby', '/advertise', '/privacy', ...recipes.map((recipe) => recipePath(recipe.id))];
  const urls = paths.map((path) => `  <url><loc>${escapeHtml(`${siteUrl}${path}`)}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
