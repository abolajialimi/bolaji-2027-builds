// Builds the HTML <head> for every page at build time, so search engines and link previews
// (iMessage, WhatsApp, Facebook, X) see each page's own title, description, address and photo
// without running any JavaScript. What goes in them is in content/seo.ts.

import { ingredientText, recipePath, type Recipe, OLD_RECIPES_PATH, RECIPES_PATH } from './recipe-schema';
import { breadcrumbData, jsonLd, PARENT, pageSeo, PAGES, productSeo, recipeSeo, SITE_NAME, websiteData, type PageSeo } from './seo';
import { products } from './shop-catalog';

export { recipeDescription } from './seo';

function escapeHtml(text: string) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function absolute(url: string, siteUrl?: string) {
  if (/^https?:\/\//.test(url)) return url;
  return siteUrl ? `${siteUrl}${url.startsWith('/') ? '' : '/'}${url}` : url;
}

// schema.org Recipe data, used by Google for recipe search results.
// Calories are left out on purpose: they are unverified estimates.
function recipeData(recipe: Recipe, siteUrl?: string) {
  const seo = recipeSeo(recipe);
  return {
    '@context': 'https://schema.org',
    '@type': 'Recipe',
    name: recipe.keyword ? `${recipe.title} (${recipe.keyword})` : recipe.title,
    description: seo.description,
    image: [absolute(recipe.image, siteUrl)],
    author: { '@type': 'Organization', name: SITE_NAME, parentOrganization: { '@type': 'Organization', name: PARENT.name, url: PARENT.url } },
    recipeCategory: recipe.type,
    keywords: [recipe.keyword, `${recipe.type.toLowerCase()} recipe`, recipe.goal.toLowerCase()].filter(Boolean).join(', '),
    totalTime: `PT${recipe.time}M`,
    recipeYield: `${recipe.servings} ${recipe.servings === 1 ? 'serving' : 'servings'}`,
    recipeIngredient: recipe.ingredients.map((item) => ingredientText(item)),
    recipeInstructions: recipe.steps.map((step) => ({ '@type': 'HowToStep', text: step })),
    ...(siteUrl ? { url: `${siteUrl}${recipePath(recipe)}` } : {}),
  };
}

// Replaces the template's title and description, and adds the address, preview and data tags.
export function pageHtml(template: string, page: PageSeo, siteUrl?: string, data: unknown[] = [], type = 'website') {
  const url = siteUrl ? `${siteUrl}${page.path}` : undefined;
  const tags = [
    ...(page.index ? [] : ['<meta name="robots" content="noindex" />']),
    `<meta property="og:type" content="${type}" />`,
    `<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />`,
    `<meta property="og:title" content="${escapeHtml(page.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(page.description)}" />`,
    ...(page.image ? [`<meta property="og:image" content="${escapeHtml(absolute(page.image, siteUrl))}" />`, `<meta property="og:image:alt" content="${escapeHtml(page.imageAlt || '')}" />`, '<meta name="twitter:card" content="summary_large_image" />'] : []),
    ...(url && page.index ? [`<link rel="canonical" href="${escapeHtml(url)}" />`, `<meta property="og:url" content="${escapeHtml(url)}" />`] : []),
    ...data.map((item) => `<script type="application/ld+json">${jsonLd(item)}</script>`),
  ];
  const titleTag = /<title>[\s\S]*?<\/title>/;
  const descriptionTag = /<meta name="description" content="[^"]*" \/>/;
  if (!titleTag.test(template) || !descriptionTag.test(template)) {
    throw new Error('index.html needs a <title> and a <meta name="description" content="..." /> tag for pages to be built.');
  }
  return template
    .replace(titleTag, `<title>${escapeHtml(page.title)}</title>`)
    .replace(descriptionTag, `<meta name="description" content="${escapeHtml(page.description)}" />\n    ${tags.join('\n    ')}`);
}

export function recipePageHtml(template: string, recipe: Recipe, siteUrl?: string) {
  const crumbs = breadcrumbData([['Recipes', '/recipes'], [`${recipe.type} recipes`, `/recipes?type=${recipe.type.toLowerCase()}`], [recipe.title, recipePath(recipe)]], siteUrl);
  return pageHtml(template, recipeSeo(recipe), siteUrl, [recipeData(recipe, siteUrl), crumbs], 'article');
}

// Any other page. Unknown addresses (product pages) are built as "don't list" pages.
export function routePageHtml(template: string, path: string, siteUrl?: string, shopOpen = false) {
  const known = pageSeo(path);
  const product = products.find((item) => `/shop/${item.id}` === path);
  const page: PageSeo = product ? productSeo(product, shopOpen) : known
    ? { ...known, index: known.index || (shopOpen && path === '/shop') }
    : { path, title: SITE_NAME, description: 'SJT: smoothie, juice and tea recipes for real life.', index: false };
  return pageHtml(template, page, siteUrl, path === '/recipes' ? [websiteData(siteUrl)] : []);
}

export function sitemapXml(recipes: Recipe[], siteUrl: string, shopOpen = false) {
  const paths = [...PAGES.filter((page) => page.index || (shopOpen && page.path === '/shop')).map((page) => page.path), ...recipes.filter((recipe) => !recipe.draft).map((recipe) => recipePath(recipe))];
  const urls = paths.map((path) => `  <url><loc>${escapeHtml(`${siteUrl}${path}`)}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function robotsTxt(siteUrl?: string) {
  return ['User-agent: *', 'Allow: /', 'Disallow: /admin', 'Disallow: /account', 'Disallow: /api/', 'Disallow: /shop/bag', 'Disallow: /shop/checkout', 'Disallow: /shop/order', '', ...(siteUrl ? [`Sitemap: ${siteUrl}/sitemap.xml`] : [])].join('\n') + '\n';
}

// Cloudflare Pages redirects (the first matching line wins): old recipe names (/recipes/sunrise)
// → the search-friendly address, then anything left under the old /blog section → /recipes.
export function redirectsFile(recipes: Recipe[]) {
  const renamed = recipes.filter((recipe) => recipe.slug !== recipe.id);
  return [
    ...renamed.map((recipe) => `${RECIPES_PATH}/${recipe.id} ${recipePath(recipe)} 301`),
    ...recipes.map((recipe) => `${OLD_RECIPES_PATH}/${recipe.id} ${recipePath(recipe)} 301`),
    ...renamed.map((recipe) => `${OLD_RECIPES_PATH}/${recipe.slug} ${recipePath(recipe)} 301`),
    `${OLD_RECIPES_PATH} ${RECIPES_PATH} 301`,
    `${OLD_RECIPES_PATH}/* ${RECIPES_PATH}/:splat 301`,
  ].join('\n') + '\n';
}
