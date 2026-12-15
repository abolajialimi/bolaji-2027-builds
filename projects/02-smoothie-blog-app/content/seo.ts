// Search engine basics for every page: title, description, main search phrase, and whether
// search engines should list the page. Browser-safe: used by the build (static HTML <head>),
// the app (when moving between pages) and Admin → SEO (the 7-place check).
// The plan behind it is docs/SEO-AND-GROWTH.md.

import { recipePath, type Recipe } from './recipe-schema';
import type { Product } from './shop-catalog';

export const SITE_NAME = 'SJT by Apinke Studio';
export const SITE_SHORT = 'SJT';
// The business that runs SJT. Its own site is apinkestudio.com.
export const PARENT = { name: 'Apinke Studio', url: 'https://apinkestudio.com' };

export type PageSeo = {
  path: string;
  title: string;          // <title>: under 60 characters, phrase first
  description: string;    // <meta name="description">: under 160 characters, phrase first
  keyword?: string;       // the main phrase readers search for
  heading?: string;       // the page's <h1> text (for the check)
  index: boolean;         // false: "don't list this page" (private, empty or not open yet)
  image?: string;
  imageAlt?: string;
};

// Public pages. Private ones (account, bag, checkout, admin) are never listed.
export const PAGES: PageSeo[] = [
  { path: '/recipes', title: 'Smoothie, Juice & Tea Recipes · SJT by Apinke Studio', keyword: 'smoothie, juice and tea recipes', heading: 'Smoothie, juice & tea recipes. A little good in your glass.',
    description: 'Smoothie, juice and tea recipes for real life: blended, pressed or steeped, most in 10 minutes, each with the story of what’s in the glass.', index: true },
  { path: '/nearby', title: 'Smoothie & Juice Bars Near You · SJT', keyword: 'smoothie and juice bars near me', heading: 'Smoothie bars, juice bars & tea shops near you. Find a good sip nearby.',
    description: 'Find smoothie bars, juice bars and tea shops near you on a map, with opening hours and directions, or make the drink at home with an SJT recipe.', index: true },
  { path: '/shop', title: 'Smoothie & Tea Gifts · SJT Shop', keyword: 'smoothie and tea gifts', heading: 'Objects for the good ritual.',
    description: 'Smoothie and tea gifts from SJT: insulated cups, mugs, cutting boards and gift sets in SJT designs. Coming soon.', index: false },
  { path: '/advertise', title: 'Advertise on a Smoothie & Tea Recipe Blog · SJT', heading: 'Advertise with SJT.',
    description: 'Reach readers who make smoothies, juices and tea at home. Sponsored recipes and placements on the SJT recipe blog.', index: true },
  { path: '/privacy', title: 'Privacy · SJT', description: 'How SJT handles your information, in plain words: no ads, no tracking cookies, and what happens if you join the email list.', index: true },
  { path: '/help/shipping', title: 'Shipping & Delivery · SJT', description: 'How SJT orders are made, packed and delivered, and how long delivery takes.', index: false },
  { path: '/help/returns', title: 'Returns & Exchanges · SJT', description: 'How to return or exchange an SJT order.', index: false },
  { path: '/help/contact', title: 'Customer Support · SJT', description: 'Contact SJT about an order, a recipe or anything else.', index: true },
  { path: '/order-status', title: 'Check Order Status · SJT', description: 'Check an SJT order with its number and your email.', index: false },
  { path: '/account', title: 'My Account · SJT', description: 'Your SJT account.', index: false },
  { path: '/account/sign-in', title: 'Sign in · SJT', description: 'Sign in to SJT with a link sent to your email.', index: false },
  { path: '/shop/bag', title: 'Bag · SJT Shop', description: 'Your SJT bag.', index: false },
  { path: '/shop/checkout', title: 'Checkout · SJT Shop', description: 'SJT checkout.', index: false },
  { path: '/shop/order', title: 'Order confirmation · SJT Shop', description: 'Your SJT order.', index: false },
  { path: '/admin', title: 'Admin · SJT', description: 'SJT admin.', index: false },
];

export const pageSeo = (path: string) => PAGES.find((page) => page.path === (path === '/' ? '/recipes' : path));

// "peach ginger smoothie" → "Peach Ginger Smoothie"
export const titleCase = (text: string) => text.replace(/\b([a-z])/g, (letter) => letter.toUpperCase()).replace(/(?<=\S )(And|Or|With|Of|The|A|An|In|On|At|To|By|For)\b/g, (word) => word.toLowerCase());
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function shorten(text: string, max = 158) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:—–-]+$/, '')}…`;
}

// The plain line under a recipe's heading: says what it is in the words people search for.
export function recipeIntro(recipe: Recipe) {
  if (!recipe.keyword) return '';
  const article = /^[aeiou]/i.test(recipe.keyword) ? 'an' : 'a';
  return `How to make ${article} ${recipe.keyword} at home: ${recipe.ingredients.length} ingredients, ${recipe.time} minutes, serves ${recipe.servings}.`;
}

// Title: "Peach Ginger Smoothie Recipe: The Slow Morning · SJT". If that's too long for
// Google (about 60 characters), the recipe name is left out; the phrase always stays.
export function recipeTitle(recipe: Recipe) {
  if (!recipe.keyword) return `${recipe.title} · ${recipe.type} Recipe · SJT`;
  const phrase = `${titleCase(recipe.keyword)} Recipe`;
  const full = `${phrase}: ${titleCase(recipe.title)} · SJT`;
  return full.length <= 62 ? full : `${phrase} · SJT`;
}

// Description: phrase first, then what's in it, time and servings, then the story.
export function recipeDescription(recipe: Recipe) {
  const lead = recipe.keyword
    ? `${sentence(recipe.keyword)} recipe with ${recipe.deck.toLowerCase().replace(/ & /g, ' and ')}. Ready in ${recipe.time} minutes, serves ${recipe.servings}.`
    : `${recipe.deck}.`;
  return shorten(`${lead} ${recipe.story[0]}`);
}

export function recipeSeo(recipe: Recipe): PageSeo {
  return { path: recipePath(recipe), title: recipeTitle(recipe), description: recipeDescription(recipe), keyword: recipe.keyword, heading: `${recipe.title} ${recipe.keyword || ''}`.trim(), index: !recipe.draft, image: recipe.image, imageAlt: recipe.imageAlt };
}

// Shop products: listed by search engines only once the shop is open.
export function productSeo(product: Product, shopOpen = false): PageSeo {
  return { path: `/shop/${product.id}`, title: `${product.name} · SJT Shop`, description: shorten(product.description), heading: product.name, index: shopOpen, image: product.image, imageAlt: product.imageAlt };
}

// ------------------------------------------------------------ the 7-place check

export type SeoPlace = 'title' | 'address' | 'heading' | 'text' | 'linkText' | 'altText' | 'description';
export const SEO_PLACES: [SeoPlace, string][] = [
  ['title', 'Page title'], ['address', 'Web address'], ['heading', 'Heading'], ['text', 'Text'],
  ['linkText', 'Link text'], ['altText', 'Image alt text'], ['description', 'Page description'],
];
// ok: true (fine), false (missing), null (can't be checked automatically: look at the page).
export type SeoCheck = { place: SeoPlace; ok: boolean | null; note: string };

const STOP = new Set(['and', 'or', 'with', 'the', 'a', 'of', 'for', 'in', 'near', 'me', 'recipe', 'recipes']);
// The words that matter in a phrase: "smoothie and juice bars near me" → smoothie, juice, bars.
export const phraseWords = (phrase: string) => phrase.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word && !STOP.has(word));
const normal = (text: string) => ` ${text.toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `;
// Every word of the phrase appears (as a word, allowing a plural "s").
export const hasPhrase = (text: string, phrase: string) => {
  const words = phraseWords(phrase);
  const haystack = normal(text);
  return words.length > 0 && words.every((word) => [word, `${word}s`, word.replace(/s$/, '')].some((form) => haystack.includes(` ${form} `)));
};

// Checks a page's 7 places. text: the words on the page; linkText: the text of links to it.
// Leave either out when it can't be known here; that place is then "look at the page".
export function seoChecks(page: PageSeo, text?: string, linkText?: string): SeoCheck[] {
  const phrase = page.keyword;
  if (!phrase) return SEO_PLACES.map(([place]) => ({ place, ok: false, note: 'No search phrase chosen yet.' }));
  const check = (place: SeoPlace, ok: boolean | null, good: string, bad: string): SeoCheck => ({ place, ok, note: ok === false ? bad : good });
  const slug = (page.path.split('/').pop() || '').replace(/-/g, ' ');
  return [
    check('title', hasPhrase(page.title, phrase) && page.title.length <= 65, `“${page.title}” (${page.title.length} characters)`, page.title.length > 65 ? `Too long for Google: ${page.title.length} characters (keep under 60).` : 'The phrase isn’t in the title.'),
    page.path === '/recipes'
      ? check('address', null, 'The home page: its address is the domain', '')
      : check('address', hasPhrase(slug, phrase), page.path, `${page.path} doesn’t contain the phrase’s words.`),
    check('heading', Boolean(page.heading && hasPhrase(page.heading, phrase)), 'In the main heading', `The main heading (“${page.heading || 'none'}”) doesn’t contain the phrase.`),
    text === undefined ? check('text', null, 'Look at the page: use the phrase in the first paragraph', '') : check('text', hasPhrase(text, phrase), 'In the page text', 'The page text doesn’t use the phrase.'),
    linkText === undefined ? check('linkText', null, 'Ask sites that link here to use the phrase in the link', '') : check('linkText', hasPhrase(linkText, phrase), 'Links on SJT to this page show the phrase', 'Links to this page don’t show the phrase.'),
    page.imageAlt === undefined
      ? check('altText', null, 'No main photo', '')
      : check('altText', hasPhrase(page.imageAlt, phrase), `“${page.imageAlt}”`, `“${page.imageAlt}” doesn’t name the drink. Fine for a stock photo; describe the real photo by name.`),
    check('description', hasPhrase(page.description, phrase) && page.description.length <= 160, `${page.description.length} characters`, page.description.length > 160 ? `Too long: ${page.description.length} characters (keep under 160).` : 'The phrase isn’t in the description.'),
  ];
}

// Recipe pages: the text is the deck, story and ingredients; links show the name and the phrase.
export function recipeChecks(recipe: Recipe) {
  const page = recipeSeo(recipe);
  const text = [recipeIntro(recipe), recipe.deck, ...recipe.story, ...recipe.ingredients.map((item) => item.name), ...recipe.steps].join(' ');
  return seoChecks(page, text, `${recipe.title} ${recipe.keyword || ''}`);
}

// ------------------------------------------------------------ structured data

// Escape "<" so text can never close a <script> tag early.
export const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c');

export function breadcrumbData(items: [string, string][], siteUrl?: string) {
  return {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, path], index) => ({ '@type': 'ListItem', position: index + 1, name, ...(siteUrl ? { item: `${siteUrl}${path}` } : {}) })),
  };
}

export function websiteData(siteUrl?: string) {
  return {
    '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, alternateName: [SITE_SHORT, 'SJT Smoothies, Juices & Tea'],
    publisher: { '@type': 'Organization', name: SITE_NAME, parentOrganization: { '@type': 'Organization', name: PARENT.name, url: PARENT.url } },
    ...(siteUrl ? { url: `${siteUrl}/recipes`, potentialAction: { '@type': 'SearchAction', target: `${siteUrl}/recipes?q={search_term_string}`, 'query-input': 'required name=search_term_string' } } : {}),
  };
}
