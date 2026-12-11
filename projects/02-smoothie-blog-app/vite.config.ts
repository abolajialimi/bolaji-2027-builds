import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { loadRecipes } from './content/recipe-content';
import { recipePageHtml, sitemapXml } from './content/recipe-pages';
import { products } from './content/shop-catalog';
import { createPayment, type CheckoutEnv } from './server/checkout';
import type { Connect } from 'vite';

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
      for (const route of ['blog', 'nearby', 'shop', 'shop/bag', 'shop/checkout', 'shop/order', 'advertise', 'privacy']) {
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

// The payment server piece (server/checkout.ts), served by `npm run dev` and `npm run preview`.
// On Cloudflare Pages the same code runs from functions/api/checkout/payment-intent.ts.
function sjtCheckoutApi(env: CheckoutEnv): Plugin {
  const handler: Connect.NextHandleFunction = (req, res, next) => {
    if (req.url?.split('?')[0] !== '/api/checkout/payment-intent') return next();
    const reply = (status: number, body: unknown) => {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      res.end(JSON.stringify(body));
    };
    if (req.method !== 'POST') return reply(405, { error: 'Use POST.' });
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; if (raw.length > 100_000) req.destroy(); });
    req.on('end', async () => {
      try {
        const result = await createPayment(JSON.parse(raw), env);
        reply(result.status, result.body);
      } catch {
        reply(400, { error: 'Something went wrong. Please try again.' });
      }
    });
  };
  return {
    name: 'sjt-checkout-api',
    configureServer(server) { server.middlewares.use(handler); },
    configurePreviewServer(server) { server.middlewares.use(handler); },
  };
}

export default defineConfig(({ mode }) => {
  const root = fileURLToPath(new URL('.', import.meta.url));
  const env = loadEnv(mode, root, 'SJT_');
  // Server-only values: read here, never sent to the browser.
  const serverEnv = loadEnv(mode, root, ['STRIPE_', 'SJT_ALLOW_']);
  const siteUrl = env.SJT_SITE_URL?.trim().replace(/\/+$/, '') || undefined;
  if (siteUrl && !/^https?:\/\/[^/]+$/.test(siteUrl)) {
    throw new Error(`SJT_SITE_URL should be just the site address, like https://sjt.example, got "${env.SJT_SITE_URL}".`);
  }
  return { plugins: [react(), sjtRecipes(siteUrl), sjtCheckoutApi(serverEnv)] };
});
