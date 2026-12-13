// Keeps the page's <title>, description and address tags in step as readers move between
// pages without a reload. Search engines read the HTML the build writes for each address
// (content/recipe-pages.ts); this only keeps tabs, bookmarks and shares right. It never
// changes "noindex", which comes from the page's own HTML.

import type { PageSeo } from '../content/seo';

function element(selector: string, make: () => HTMLElement) {
  return document.head.querySelector<HTMLElement>(selector) || document.head.appendChild(make());
}

function meta(attribute: 'name' | 'property', key: string, value: string) {
  element(`meta[${attribute}="${key}"]`, () => {
    const made = document.createElement('meta');
    made.setAttribute(attribute, key);
    return made;
  }).setAttribute('content', value);
}

export function setPageMeta(page: Pick<PageSeo, 'title' | 'description' | 'path'>) {
  document.title = page.title;
  meta('name', 'description', page.description);
  meta('property', 'og:title', page.title);
  meta('property', 'og:description', page.description);
  // Only where the build wrote one (the site address is set), keeping the site address it chose.
  const canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (canonical) canonical.href = `${new URL(canonical.href).origin}${page.path}`;
}
