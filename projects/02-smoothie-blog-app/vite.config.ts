import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { loadRecipes } from './content/recipe-content';
import { recipePageHtml, redirectsFile, robotsTxt, routePageHtml, sitemapXml } from './content/recipe-pages';
import { products } from './content/shop-catalog';
import { handleApi, type ApiEnv } from './server/api';
import { fileStore, localFiles } from './server/store-file';
import { recipeFolder } from './server/recipes-folder';
import type { Connect } from 'vite';

const RECIPES_DIR = fileURLToPath(new URL('./content/recipes', import.meta.url));
const MODULE_ID = 'virtual:sjt-recipes';
const RESOLVED_ID = `\0${MODULE_ID}`;

// Turns content/recipes/*.md into `import recipes from 'virtual:sjt-recipes'`.
// Drafts show in `npm run dev` and are left out of `npm run build`.
// On build it also writes one HTML page per route and per recipe
// (dist/recipes/<recipe>/index.html), so every address works on any static host.
function sjtRecipes(siteUrl: string | undefined, shopOpen: boolean): Plugin {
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
      // The home page shows the blog, so it carries the blog's title and description.
      index.source = routePageHtml(template, '/recipes', siteUrl, shopOpen);
      for (const route of ['recipes', 'nearby', 'shop', 'shop/bag', 'shop/checkout', 'shop/order', 'advertise', 'privacy', 'help/shipping', 'help/returns', 'help/contact', 'order-status', 'account', 'account/sign-in', 'admin']) {
        this.emitFile({ type: 'asset', fileName: `${route}/index.html`, source: routePageHtml(template, `/${route}`, siteUrl, shopOpen) });
      }
      // Product pages stay locked until the shop preview is on; the files just make the addresses work.
      for (const product of products.filter((item) => item.details)) {
        this.emitFile({ type: 'asset', fileName: `shop/${product.id}/index.html`, source: routePageHtml(template, `/shop/${product.id}`, siteUrl, shopOpen) });
      }
      const recipes = loadRecipes(RECIPES_DIR, false);
      for (const recipe of recipes) {
        this.emitFile({ type: 'asset', fileName: `recipes/${recipe.slug}/index.html`, source: recipePageHtml(template, recipe, siteUrl) });
      }
      // Old recipe addresses (/blog/…, /recipes/sunrise) move permanently to the search-friendly ones.
      this.emitFile({ type: 'asset', fileName: '_redirects', source: redirectsFile(recipes) });
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robotsTxt(siteUrl) });
      if (siteUrl) {
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemapXml(recipes, siteUrl, shopOpen) });
      } else {
        this.warn('SJT_SITE_URL is not set, so pages have no canonical link and no sitemap.xml was written. Set it once the domain is chosen.');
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

// Dev only: saves the shop card pictures made by saveProductStills() in src/DesignViewer.tsx
// to public/shop/<product>.webp. Not part of `npm run preview` or the live site.
function sjtProductStills(root: string): Plugin {
  return {
    name: 'sjt-product-stills',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__dev/product-still', (req, res) => {
        const send = (status: number) => { res.statusCode = status; res.end(); };
        const host = req.headers.host || '';
        if (req.method !== 'POST' || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) || (req.headers.origin && req.headers.origin !== `http://${host}`)) return send(403);
        let body = '';
        req.setEncoding('utf8');
        req.on('data', (chunk: string) => { body += chunk; if (body.length > 3_000_000) req.destroy(); });
        req.on('end', () => {
          try {
            const { id, image } = JSON.parse(body) as { id: string; image: string };
            const match = /^data:image\/webp;base64,([A-Za-z0-9+/=]+)$/.exec(image);
            if (!products.some((product) => product.id === id && product.details?.preview) || !match) return send(400);
            mkdirSync(`${root}public/shop`, { recursive: true });
            writeFileSync(`${root}public/shop/${id}.webp`, Buffer.from(match[1], 'base64'));
            send(204);
          } catch { send(400); }
        });
      });
    },
  };
}

// The SJT server (server/api.ts), served by `npm run dev` and `npm run preview` with a local
// database file. On Cloudflare Pages the same code runs from functions/api/[[path]].ts.
function sjtApi(env: ApiEnv, dataFile: string): Plugin {
  const store = fileStore(dataFile);
  const files = localFiles(dataFile.replace(/[^/]+$/, 'uploads'));
  // Admin's recipe editor saves straight into content/recipes on this Mac (never to GitHub).
  const recipes = recipeFolder(RECIPES_DIR);
  const handler: Connect.NextHandleFunction = (req, res, next) => {
    if (!req.url?.startsWith('/api/')) return next();
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => { size += chunk.length; if (size > 2_000_000) req.destroy(); else chunks.push(chunk); });
    req.on('end', async () => {
      const headers = new Headers();
      for (const [name, value] of Object.entries(req.headers)) if (typeof value === 'string') headers.set(name, value);
      const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
      const request = new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers, body: hasBody ? Buffer.concat(chunks) : undefined });
      const response = await handleApi(request, env, store, files, recipes);
      res.statusCode = response.status;
      response.headers.forEach((value, name) => { if (name !== 'set-cookie') res.setHeader(name, value); });
      const cookies = response.headers.getSetCookie();
      if (cookies.length) res.setHeader('Set-Cookie', cookies);
      res.end(Buffer.from(await response.arrayBuffer()));
    });
  };
  return {
    name: 'sjt-api',
    configureServer(server) { server.middlewares.use(handler); },
    configurePreviewServer(server) { server.middlewares.use(handler); },
  };
}

export default defineConfig(({ mode }) => {
  const root = fileURLToPath(new URL('.', import.meta.url));
  const env = loadEnv(mode, root, 'SJT_');
  // Server-only values: read here, never sent to the browser.
  const serverEnv: ApiEnv = { ...loadEnv(mode, root, ['STRIPE_', 'SJT_ALLOW_', 'SJT_ADMIN_', 'RESEND_', 'SJT_EMAIL_', 'SJT_SHOP_']), SJT_DEV_LOGIN_LINKS: 'true', SJT_PRACTICE_ORDERS: 'true' };
  const siteUrl = env.SJT_SITE_URL?.trim().replace(/\/+$/, '') || undefined;
  if (siteUrl && !/^https?:\/\/[^/]+$/.test(siteUrl)) {
    throw new Error(`SJT_SITE_URL should be just the site address, like https://sjt.example, got "${env.SJT_SITE_URL}".`);
  }
  return { plugins: [react(), sjtRecipes(siteUrl, env.SJT_SHOP_OPEN === 'true'), sjtApi(serverEnv, `${root}.data/sjt-dev.json`), sjtProductStills(root)] };
});
