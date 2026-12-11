import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { loadRecipes } from './content/recipe-content';
import { recipePageHtml, sitemapXml } from './content/recipe-pages';
import { products } from './content/shop-catalog';

const RECIPES_DIR = fileURLToPath(new URL('./content/recipes', import.meta.url));
const MODULE_ID = 'virtual:sjt-recipes';
const RESOLVED_ID = `\0${MODULE_ID}`;

// Turns content/recipes/*.md into `import recipes from 'virtual:sjt-recipes'`.
// Drafts show in `npm run dev` and are left out of `npm run build`.
// On build it also writes one HTML page per route and per recipe
// (dist/blog/<recipe>/index.html), so every address works on any static host.
function sjtRecipes(siteUrl: string | undefined): Plugin {
  let includeDrafts = false;
  return {
    name: 'sjt-recipes',
    configResolved(config) {
      includeDrafts = config.command === 'serve';
    },
    resolveId(id) {
      return id === MODULE_ID ? RESOLVED_ID : undefined;
    },
    load(id) {
      if (id !== RESOLVED_ID) return undefined;
      return `export default ${JSON.stringify(loadRecipes(RECIPES_DIR, includeDrafts))};`;
    },
    generateBundle: {
      // Runs after Vite has written index.html into the bundle, so it can be copied.
      order: 'post',
      handler(_options, bundle) {
      const index = bundle['index.html'];
      if (!index || index.type !== 'asset') return;
      const template = String(index.source);
      for (const route of ['blog', 'nearby', 'shop', 'advertise', 'privacy']) {
        this.emitFile({ type: 'asset', fileName: `${route}/index.html`, source: template });
      }
      // Product pages stay locked until the shop preview is on; the files just make the addresses work.
      for (const product of products.filter((item) => item.details)) {
        this.emitFile({ type: 'asset', fileName: `shop/${product.id}/index.html`, source: template });
      }
      const recipes = loadRecipes(RECIPES_DIR, false);
      for (const recipe of recipes) {
        this.emitFile({ type: 'asset', fileName: `blog/${recipe.id}/index.html`, source: recipePageHtml(template, recipe, siteUrl) });
      }
      if (siteUrl) {
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemapXml(recipes, siteUrl) });
        this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n` });
      } else {
        this.warn('SJT_SITE_URL is not set, so recipe pages have no canonical link and no sitemap.xml was written. Set it once the domain is chosen.');
      }
      },
    },
    configureServer(server) {
      server.watcher.add(RECIPES_DIR);
      const reload = (file: string) => {
        if (!file.startsWith(RECIPES_DIR)) return;
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('add', reload);
      server.watcher.on('change', reload);
      server.watcher.on('unlink', reload);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), 'SJT_');
  const siteUrl = env.SJT_SITE_URL?.trim().replace(/\/+$/, '') || undefined;
  if (siteUrl && !/^https?:\/\/[^/]+$/.test(siteUrl)) {
    throw new Error(`SJT_SITE_URL should be just the site address, like https://sjt.example, got "${env.SJT_SITE_URL}".`);
  }
  return { plugins: [react(), sjtRecipes(siteUrl)] };
});
