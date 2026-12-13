// The SJT server: every /api/… address. Runs inside `npm run dev` on your Mac (vite.config.ts)
// and on Cloudflare Pages (functions/api/[[path]].ts), using standard web Request/Response.
//
//   Shop        POST /api/checkout/payment-intent, /confirm, /practice   GET /api/shop/products
//   Accounts    POST /api/auth/request   POST /api/auth/verify   GET /api/auth/me   POST /api/auth/logout
//               GET /api/account   PUT /api/account/profile   POST /api/orders/lookup
//   Forms       POST /api/messages        Traffic   POST /api/track
//   Uploads     POST /api/uploads (a design at print size, sent with the order)
//   Admin       /api/admin/… (signed-in admins only: emails in SJT_ADMIN_EMAILS)
//
// Until launch, SJT_SHOP_OPEN is not 'true' and every customer address above answers
// "not open yet": only admins can sign in, so the shop can be prepared in admin.

import { isDate, KEEP_DAYS, pageViewsSince, pruneVisits, trackVisit, trafficReport, type TrackInput } from './analytics';
import { products } from '../content/shop-catalog';
import { GIFT_SET_ID, settingFor, stockNeeds, stockOptionNames, type OptionStock, type ProductSetting, type ProductSettings, type ProductStatus } from '../content/shop-pricing';
import { checkOrder, createStripePayment, createStripeRefund, stripeMode, stripePaymentStatus, type CheckoutEnv, type CheckoutRequest } from './checkout';
import { emailConfigured, sendEmail, type EmailEnv } from './email';
import {
  MESSAGE_TOPICS, ORDER_STATUS_LABELS, publicMessage, publicOrder,
  type AuditEntry, type Customer, type EmailRecord, type FileStore, type LoginToken, type Message, type MessageTopic, type Order, type OrderStatus,
  type Session, type Store, type UploadRecord,
} from './types';
import { money } from '../content/shop-pricing';
import { AREAS, MILESTONES, seedArea, seedTasks, TASK_STATUSES, type Task } from '../content/launch-plan';
import { FILE_NAME, parseRecipe } from '../content/recipe-parse';
import { recipeImageOk } from '../content/recipe-form';
import { recipeGitHub, type GitHubEnv } from './recipes-github';
import { RecipeConflict, type RecipeSource } from './types';

export type ApiEnv = CheckoutEnv & EmailEnv & GitHubEnv & {
  SJT_ADMIN_EMAILS?: string;
  SJT_TEAM_EMAILS?: string;     // interns and helpers: can sign in and use admin's launch board only
  SJT_DEV_LOGIN_LINKS?: string; // 'true' only in `npm run dev`: shows sign-in links on the page
  SJT_PRACTICE_ORDERS?: string; // 'true' only in `npm run dev`: saves practice orders (no payment)
  SJT_SHOP_OPEN?: string;       // 'true' opens the shop, accounts and support to customers (launch)
};

const shopOpen = (env: ApiEnv) => env.SJT_SHOP_OPEN === 'true';
// Customer addresses that stay closed until launch. Sign-in stays open for admins only.
const SHOP_ROUTES = ['/api/shop/', '/api/checkout/', '/api/orders/', '/api/messages', '/api/account', '/api/uploads'];

type Ctx = { request: Request; url: URL; env: ApiEnv; store?: Store; files?: FileStore; recipes?: RecipeSource; admin?: string };

const SESSION_COOKIE = 'sjt_session';
const SESSION_DAYS = 30;
const LINK_MINUTES = 15;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ---------------------------------------------------------------- helpers

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers } });
const fail = (status: number, error: string, code?: string) => json({ error, code }, status);
const now = () => new Date().toISOString();
const clean = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

function randomToken(bytes = 32) {
  const data = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...data)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function sha256(text: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function cookie(request: Request, name: string) {
  const header = request.headers.get('cookie') || '';
  const found = header.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return found ? decodeURIComponent(found.slice(name.length + 1)) : undefined;
}

function sessionCookie(url: URL, value: string, maxAge: number) {
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${url.protocol === 'https:' ? '; Secure' : ''}`;
}

async function body<T>(request: Request): Promise<T | null> {
  try { return await request.json() as T; } catch { return null; }
}

const emailList = (value?: string) => (value || '').split(',').map((item) => item.trim().toLowerCase()).filter(Boolean);
const adminEmails = (env: ApiEnv) => emailList(env.SJT_ADMIN_EMAILS);
// Team members see only the launch board: no orders, customers, messages or settings.
const teamEmails = (env: ApiEnv) => emailList(env.SJT_TEAM_EMAILS).filter((email) => !adminEmails(env).includes(email));

async function currentEmail({ request, store }: Ctx) {
  const token = cookie(request, SESSION_COOKIE);
  if (!token || !store) return undefined;
  const session = await store.get<Session>('sessions', await sha256(token));
  if (!session || session.expiresAt < now()) return undefined;
  return session.email;
}

async function productSettings(store?: Store): Promise<ProductSettings> {
  if (!store) return {};
  const saved = await store.list<ProductSetting & { id: string }>('productSettings');
  return Object.fromEntries(saved.map(({ id, ...setting }) => [id, setting]));
}

async function upsertCustomer(store: Store, email: string, change: Partial<Customer>) {
  const existing = await store.get<Customer>('customers', email);
  const customer: Customer = { createdAt: now(), ...existing, ...change, email };
  await store.put('customers', email, customer);
  return customer;
}

// Sends an email and keeps a record of it. Without an email service on the dev server, the
// email isn't sent but kept in full, so it can be read in admin (Emails) while testing.
type EmailResult = 'sent' | 'preview' | 'failed';
async function deliver(ctx: Ctx, to: string, subject: string, text: string, kind: string): Promise<EmailResult> {
  const preview = !emailConfigured(ctx.env) && ctx.env.SJT_DEV_LOGIN_LINKS === 'true';
  const result: EmailResult = preview ? 'preview' : (await sendEmail(ctx.env, to, subject, text)) ? 'sent' : 'failed';
  if (ctx.store) {
    const at = now();
    const record: EmailRecord = { id: `${at.replace(/\D/g, '')}-${randomToken(4)}`, at, to, subject, kind, result, ...(preview ? { text } : {}) };
    await ctx.store.put('emails', record.id, record);
  }
  return result;
}

const SIGNATURE = '\n\nSJT · Smoothies, Juices & Tea';

function orderSummary(order: Order) {
  const lines = order.lines.map((line) => {
    const choices = Object.entries(line.choices).map(([name, value]) => `${name}: ${value}`).join(', ');
    const gift = line.gift ? `\n    Items: ${line.gift.items.map((id) => products.find((item) => item.id === id)?.name || id).join(', ')}\n    Card to ${line.gift.card.to || '—'}, from ${line.gift.card.from || '—'}` : '';
    return `  ${line.quantity} × ${line.name}${choices ? ` (${choices})` : ''}  ${money(line.lineTotal)}${line.designNote ? `\n    Design: ${line.designNote}` : ''}${gift}`;
  }).join('\n');
  return `${lines}\n\n  Subtotal ${money(order.subtotal)}\n  Shipping ${order.shipping ? money(order.shipping) : 'free'} (${order.shippingLabel})\n  Total ${money(order.total)}`;
}

// The customer's order confirmation, sent once when the order is paid.
async function sendReceipt(ctx: Ctx, order: Order) {
  if (!ctx.store) return;
  // Claim the receipt first, so two requests confirming the same order send it once.
  const claimed = await ctx.store.update<Order>('orders', order.number, (current) => current && !current.receiptSentAt ? { ...current, receiptSentAt: now() } : undefined);
  if (!claimed) return;
  const d = order.delivery;
  const result = await deliver(ctx, order.email, `Your SJT order ${order.number} is confirmed`,
    `Hello ${d.firstName},\n\nThank you for your order. We’ve got it and will start making it soon.${order.practice ? '\n\n(This was a practice order: nothing was charged.)' : ''}\n\nOrder ${order.number}\n\n${orderSummary(order)}\n\nDelivering to:\n  ${d.firstName} ${d.lastName}\n  ${[d.line1, d.line2, d.city, d.region, d.postcode, d.country].filter(Boolean).join(', ')}\n\n${order.arrival} (${order.shippingLabel.toLowerCase()} shipping).\n\nCheck your order any time at ${ctx.url.origin}/order-status with your order number and this email.${SIGNATURE}`,
    'receipt');
  // Not sent: free the claim so a later confirmation can try again.
  if (result === 'failed') await ctx.store.update<Order>('orders', order.number, (current) => current ? { ...current, receiptSentAt: undefined } : undefined);
}

// Tells the admins something needs them: a new order or a new message.
async function notifyAdmins(ctx: Ctx, subject: string, text: string, kind: string) {
  for (const email of adminEmails(ctx.env)) await deliver(ctx, email, subject, `${text}\n\nOpen admin: ${ctx.url.origin}/admin${SIGNATURE}`, kind);
}

async function audit(ctx: Ctx, action: string, target: string, detail?: string) {
  if (!ctx.store) return;
  const at = now();
  const entry: AuditEntry = { id: `${at.replace(/\D/g, '')}-${randomToken(4)}`, at, by: ctx.admin || 'system', action, target, ...(detail ? { detail: detail.slice(0, 300) } : {}) };
  await ctx.store.put('audit', entry.id, entry);
}

// ---------------------------------------------------------------- router

// recipes: where admin's recipe editor saves. Given on this Mac (the content/recipes folder);
// on the live site it's the GitHub repository when SJT_GITHUB_TOKEN and SJT_GITHUB_REPO are set.
export async function handleApi(request: Request, env: ApiEnv, store?: Store, files?: FileStore, recipes?: RecipeSource): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '');
  const method = request.method;
  const ctx: Ctx = { request, url, env, store, files, recipes: recipes || recipeGitHub(env) };

  // Changes must come from SJT's own pages, as JSON (blocks forms posted from other sites).
  if (method !== 'GET' && method !== 'HEAD') {
    const origin = request.headers.get('origin');
    if (origin && origin !== url.origin) return fail(403, 'Not allowed.');
    // Exactly application/json: "text/plain; x=application/json" can be sent cross-site without a check.
    const type = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (type !== 'application/json') return fail(415, 'Send JSON.');
  }

  try {
    if (!shopOpen(env) && SHOP_ROUTES.some((route) => path === route || path.startsWith(route))) {
      // Admins can still try the shop while it's closed.
      const email = await currentEmail(ctx);
      if (!email || !adminEmails(env).includes(email)) return fail(404, 'The SJT shop isn’t open yet.', 'shop-closed');
    }
    if (path === '/api/shop/products' && method === 'GET') return shopProducts(ctx);
    if (path === '/api/checkout/payment-intent' && method === 'POST') return paymentIntent(ctx);
    if (path === '/api/checkout/confirm' && method === 'POST') return confirmPayment(ctx);
    if (path === '/api/checkout/practice' && method === 'POST') return practiceOrder(ctx);
    if (path === '/api/track' && method === 'POST') return track(ctx);

    if (!store) return fail(503, 'Accounts and messages aren’t set up on this server yet.', 'no-store');

    if (path === '/api/auth/request' && method === 'POST') return requestLink(ctx);
    if (path === '/api/auth/verify' && method === 'POST') return verifyLink(ctx);
    if (path === '/api/auth/me' && method === 'GET') return me(ctx);
    if (path === '/api/auth/logout' && method === 'POST') return logout(ctx);
    if (path === '/api/account' && method === 'GET') return account(ctx);
    if (path === '/api/account/profile' && method === 'PUT') return saveProfile(ctx);
    if (path === '/api/orders/lookup' && method === 'POST') return lookupOrder(ctx);
    if (path === '/api/messages' && method === 'POST') return newMessage(ctx);
    if (path === '/api/uploads' && method === 'POST') return upload(ctx);

    if (path.startsWith('/api/admin/')) {
      const email = await currentEmail(ctx);
      if (!email) return fail(401, 'Please sign in.');
      const route = path.slice('/api/admin/'.length);
      if (teamEmails(env).includes(email) && (route === 'tasks' || route.startsWith('tasks/'))) return taskRoute({ ...ctx, admin: email }, route.split('/')[1], method);
      if (!adminEmails(env).includes(email)) return fail(403, 'This account isn’t an admin.');
      return admin({ ...ctx, admin: email }, route, method);
    }
    return fail(404, 'Not found.');
  } catch (error) {
    console.error('[sjt api]', error);
    return fail(500, 'Something went wrong. Please try again.');
  }
}

// ---------------------------------------------------------------- shop

async function shopProducts({ store }: Ctx) {
  const settings = await productSettings(store);
  return json({ products: Object.fromEntries(products.filter((item) => item.details).map((item) => [item.id, settingFor(item.id, settings)])) });
}

function orderFrom(checked: NonNullable<Exclude<ReturnType<typeof checkOrder>, { error: string }>>, request: CheckoutRequest, status: OrderStatus): Order {
  const time = now();
  return {
    number: checked.orderNumber, createdAt: time, updatedAt: time, status,
    email: checked.delivery.email, delivery: checked.delivery, method: checked.order.method,
    shippingLabel: checked.shippingLabel, arrival: checked.arrival,
    lines: checked.order.lines.map((line, index) => {
      const sent = request.lines[index] || {};
      const thumb = typeof sent.thumb === 'string' && sent.thumb.startsWith('data:image/') && sent.thumb.length < 60_000 ? sent.thumb : undefined;
      const printFileId = typeof sent.printFileId === 'string' && /^[A-Za-z0-9_-]{8,40}$/.test(sent.printFileId) ? sent.printFileId : undefined;
      return { ...line, designNote: clean(sent.note, 300) || undefined, spec: sent.spec, thumb, usesOwnImages: Boolean(sent.usesOwnImages), printFileId };
    }),
    subtotal: checked.order.subtotal, shipping: checked.order.shipping, total: checked.order.total, currency: 'usd',
    events: [{ at: time, status }],
  };
}

async function saveOrder(store: Store, order: Order, signedInAs?: string) {
  // Print files: keep only ones that were really uploaded, and link them to this order.
  for (const line of order.lines) {
    if (!line.printFileId) continue;
    const file = await store.get<UploadRecord>('uploads', line.printFileId);
    if (!file || (file.orderNumber && file.orderNumber !== order.number)) { delete line.printFileId; continue; }
    await store.put('uploads', file.id, { ...file, orderNumber: order.number });
  }
  await store.put('orders', order.number, order);
  const existing = await store.get<Customer>('customers', order.email);
  // The first order's delivery address becomes the saved address, ready for next time, but
  // only when the buyer is signed in as that email: anyone can type an email at checkout.
  const { email: _email, ...address } = order.delivery;
  const keepAddress = signedInAs === order.email && !(existing?.address?.line1 && existing.address.firstName);
  await upsertCustomer(store, order.email, {
    name: existing?.name || `${order.delivery.firstName} ${order.delivery.lastName}`,
    ...(keepAddress ? { address } : {}),
  });
}

async function paymentIntent(ctx: Ctx) {
  const { request, env, store } = ctx;
  const mode = stripeMode(env);
  if (mode === 'none') return fail(503, 'Payments aren’t connected yet.', 'not-configured');
  if (mode === 'live-refused') return fail(503, 'A live Stripe key is set but live payments aren’t switched on.', 'live-refused');
  const input = await body<CheckoutRequest>(request);
  if (!input) return fail(400, 'Something went wrong. Please try again.');
  const checked = checkOrder(input, await productSettings(store));
  if ('error' in checked) return fail(400, checked.error);
  if (store) {
    const existing = await store.get<Order>('orders', checked.orderNumber);
    if (existing && existing.status !== 'awaiting-payment') return fail(409, 'This order has already been placed. Please refresh the page.');
  }
  const payment = await createStripePayment(env, checked, input.lines.map((line) => line.note));
  if ('error' in payment) return fail(502, payment.error!);
  if (store) await saveOrder(store, { ...orderFrom(checked, input, 'awaiting-payment'), paymentId: payment.id, testMode: mode === 'test' }, await currentEmail(ctx));
  return json({ clientSecret: payment.clientSecret, order: checked.order, testMode: mode === 'test' });
}

async function confirmPayment(ctx: Ctx) {
  const { request, env, store } = ctx;
  const input = await body<{ orderNumber?: string }>(request);
  if (!store) return json({ status: 'unknown' });
  const order = await store.get<Order>('orders', clean(input?.orderNumber, 20));
  if (!order?.paymentId || stripeMode(env) === 'none') return fail(404, 'Order not found.');
  if (order.status !== 'awaiting-payment') return json({ status: order.status });
  const stripeStatus = await stripePaymentStatus(env, order.paymentId);
  if (stripeStatus === 'succeeded') {
    const time = now();
    // Only the request that moves it from awaiting payment to paid carries on (the order page
    // and Stripe's webhook may both confirm the same payment).
    const paid = await store.update<Order>('orders', order.number, (current) => current?.status === 'awaiting-payment'
      ? { ...current, status: 'paid', updatedAt: time, events: [...current.events, { at: time, status: 'paid' }] } : undefined);
    if (paid) await orderPlaced(ctx, paid);
    return json({ status: 'paid' });
  }
  return json({ status: stripeStatus === 'processing' ? 'processing' : 'awaiting-payment' });
}

// Takes an order's items from stock (sign -1) or puts them back (sign +1). Made-to-order
// products have no count and are left alone.
async function adjustStock(ctx: Ctx, order: Order, sign: 1 | -1) {
  const store = ctx.store!;
  const settings = await productSettings(store);
  const changed: string[] = [];
  for (const need of stockNeeds(order.lines, settings).values()) {
    const saved = await store.update<ProductSetting & { id: string }>('productSettings', need.productId, (current) => {
      if (!current) return undefined;
      if (current.optionStock) {
        if (need.value === undefined || !(need.value in current.optionStock.counts)) return undefined;
        return { ...current, optionStock: { ...current.optionStock, counts: { ...current.optionStock.counts, [need.value]: current.optionStock.counts[need.value] + sign * need.quantity } } };
      }
      return typeof current.stock === 'number' ? { ...current, stock: current.stock + sign * need.quantity } : undefined;
    });
    if (!saved) continue;
    changed.push(`${need.productId}${need.value ? ` (${need.value})` : ''} ${sign > 0 ? '+' : '−'}${need.quantity}`);
  }
  if (changed.length) await audit({ ...ctx, admin: ctx.admin || 'system' }, sign > 0 ? 'Stock returned' : 'Stock taken', order.number, changed.join(', '));
}

// Each is claimed on the order first, so stock is taken once and returned once, however many
// requests arrive together.
async function takeStock(ctx: Ctx, order: Order) {
  if (!ctx.store) return order;
  const claimed = await ctx.store.update<Order>('orders', order.number, (current) => current && !current.stockTaken ? { ...current, stockTaken: true } : undefined);
  if (!claimed) return { ...order, stockTaken: true };
  await adjustStock(ctx, order, -1);
  return claimed;
}

async function returnStock(ctx: Ctx, order: Order) {
  if (!order.stockTaken || order.stockReturned || !ctx.store) return order;
  const claimed = await ctx.store.update<Order>('orders', order.number, (current) => current?.stockTaken && !current.stockReturned ? { ...current, stockReturned: true } : undefined);
  if (claimed) await adjustStock(ctx, order, 1);
  return { ...order, stockReturned: true };
}

// A paid order: stock, the customer's receipt, and a note to the admins.
async function orderPlaced(ctx: Ctx, placed: Order) {
  const order = await takeStock(ctx, placed);
  await sendReceipt(ctx, order);
  const items = order.lines.reduce((sum, line) => sum + line.quantity, 0);
  await notifyAdmins(ctx, `New SJT order ${order.number}: ${money(order.total)}${order.practice ? ' (practice)' : ''}`,
    `${order.delivery.firstName} ${order.delivery.lastName} (${order.email}) ordered ${items} item${items === 1 ? '' : 's'}, ${money(order.total)}, ${order.shippingLabel}.\n\n${orderSummary(order)}${order.lines.some((line) => line.usesOwnImages && !line.printFileId) ? '\n\n⚠ A design uses the customer’s own image and its print file didn’t upload. Ask the customer for it.' : ''}`,
    'admin-order');
}

// Lets the whole flow be tried on the dev server before Stripe is connected. Never saved on the
// live site (the checkout then keeps the practice order on the device only), and refused once
// a Stripe key is set, so nobody can record an unpaid "paid" order.
async function practiceOrder(ctx: Ctx) {
  const { request, env, store } = ctx;
  if (env.SJT_PRACTICE_ORDERS !== 'true') return fail(404, 'Practice orders are only saved on the dev server.');
  if (stripeMode(env) !== 'none') return fail(403, 'Payments are connected, so practice orders are off.');
  const input = await body<CheckoutRequest>(request);
  if (!input) return fail(400, 'Something went wrong. Please try again.');
  const checked = checkOrder(input, await productSettings(store));
  if ('error' in checked) return fail(400, checked.error);
  if (store) {
    if (await store.get<Order>('orders', checked.orderNumber)) return fail(409, 'This order has already been placed.');
    const order: Order = { ...orderFrom(checked, input, 'paid'), practice: true };
    await saveOrder(store, order, await currentEmail(ctx));
    await orderPlaced(ctx, order);
  }
  return json({ ok: true, order: checked.order });
}

// ---------------------------------------------------------------- traffic

// Counts a page view, or the moment someone leaves a page (server/analytics.ts says how,
// without cookies or saving anyone's internet address).
async function track({ request, store }: Ctx) {
  if (!store) return new Response(null, { status: 204 });
  try { await trackVisit(request, store, (await body<TrackInput>(request)) || undefined); } catch { /* counting never breaks a page */ }
  return new Response(null, { status: 204 });
}

// ---------------------------------------------------------------- sign-in

async function requestLink({ request, url, env, store }: Ctx) {
  const input = await body<{ email?: string; next?: string }>(request);
  const email = clean(input?.email, 200).toLowerCase();
  if (!EMAIL.test(email)) return fail(400, 'Enter a valid email address.');
  const next = /^\/(account|admin)(\/|$|\?)/.test(input?.next || '') ? input!.next! : '/account';
  // At most 3 links per email every 10 minutes.
  const recent = (await store!.list<LoginToken>('loginTokens')).filter((item) => item.email === email && Date.parse(item.createdAt) > Date.now() - 10 * 60_000);
  if (recent.length >= 3) return fail(429, 'We’ve sent a few links already. Please check your email, or try again in 10 minutes.');
  // While the shop is closed only admins get a link. Everyone gets the same answer, so the
  // reply doesn't reveal which emails are admins.
  if (!shopOpen(env) && !adminEmails(env).includes(email) && !teamEmails(env).includes(email)) return json({ ok: true });
  const token = randomToken();
  const created = new Date();
  await store!.put<LoginToken>('loginTokens', await sha256(token), {
    email, next, createdAt: created.toISOString(), expiresAt: new Date(created.getTime() + LINK_MINUTES * 60_000).toISOString(),
  });
  // The link opens a page that signs in when the button is pressed, so email scanners that
  // open links in advance can't use it up.
  const link = `${url.origin}/account/sign-in?token=${token}`;
  const sent = await sendEmail(env, email, 'Your SJT sign-in link',
    `Hello,\n\nUse this link to sign in to SJT. It works once and expires in ${LINK_MINUTES} minutes:\n\n${link}\n\nIf you didn’t ask for it, you can ignore this email.\n\nSJT · Smoothies, Juices & Tea`);
  if (!sent && env.SJT_DEV_LOGIN_LINKS === 'true') {
    console.log(`[sjt] sign-in link for ${email}: ${link}`);
    return json({ ok: true, devLink: link });
  }
  if (!sent) return fail(503, 'Sign-in emails aren’t set up yet.', 'no-email');
  return json({ ok: true });
}

async function verifyLink({ request, url, store }: Ctx) {
  const token = clean((await body<{ token?: string }>(request))?.token, 100);
  const id = await sha256(token);
  const login = await store!.get<LoginToken>('loginTokens', id);
  await store!.remove('loginTokens', id);
  if (!login || login.expiresAt < now()) return fail(400, 'This sign-in link has expired or was already used. Please ask for a new one.', 'expired');
  const session = randomToken();
  const created = new Date();
  await store!.put<Session>('sessions', await sha256(session), {
    email: login.email, createdAt: created.toISOString(), expiresAt: new Date(created.getTime() + SESSION_DAYS * 86_400_000).toISOString(),
  });
  await upsertCustomer(store!, login.email, { lastSignInAt: created.toISOString() });
  return json({ ok: true, next: login.next }, 200, { 'Set-Cookie': sessionCookie(url, session, SESSION_DAYS * 86_400) });
}

async function me(ctx: Ctx) {
  const email = await currentEmail(ctx);
  if (!email) return json({ signedIn: false });
  return json({ signedIn: true, email, isAdmin: adminEmails(ctx.env).includes(email), isTeam: teamEmails(ctx.env).includes(email) });
}

async function logout(ctx: Ctx) {
  const token = cookie(ctx.request, SESSION_COOKIE);
  if (token) await ctx.store!.remove('sessions', await sha256(token));
  return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(ctx.url, '', 0) });
}

// ---------------------------------------------------------------- customer account

async function account(ctx: Ctx) {
  const email = await currentEmail(ctx);
  if (!email) return fail(401, 'Please sign in.');
  const { adminNote: _note, ...customer } = (await ctx.store!.get<Customer>('customers', email)) || { email };
  const messages = (await ctx.store!.list<Message>('messages')).filter((message) => message.email === email)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(publicMessage);
  const orders = (await ctx.store!.list<Order>('orders'))
    .filter((order) => order.email === email && order.status !== 'awaiting-payment')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(publicOrder);
  return json({ email, isAdmin: adminEmails(ctx.env).includes(email), customer, orders, messages });
}

async function saveProfile(ctx: Ctx) {
  const email = await currentEmail(ctx);
  if (!email) return fail(401, 'Please sign in.');
  const input = await body<{ name?: string; address?: Record<string, string> }>(ctx.request);
  const a = input?.address || {};
  const address = {
    firstName: clean(a.firstName, 80), lastName: clean(a.lastName, 80), phone: clean(a.phone, 40), country: clean(a.country, 2),
    line1: clean(a.line1, 200), line2: clean(a.line2, 200), city: clean(a.city, 100), region: clean(a.region, 100), postcode: clean(a.postcode, 20),
  };
  const { adminNote: _note, ...customer } = await upsertCustomer(ctx.store!, email, { name: clean(input?.name, 120) || undefined, address });
  return json({ customer });
}

// Order status without an account: needs the order number and the email it was placed with.
async function lookupOrder(ctx: Ctx) {
  const input = await body<{ number?: string; email?: string }>(ctx.request);
  const number = clean(input?.number, 20).toUpperCase();
  const email = clean(input?.email, 200).toLowerCase();
  const order = number ? await ctx.store!.get<Order>('orders', number) : undefined;
  if (!order || order.email !== email || order.status === 'awaiting-payment') {
    return fail(404, 'We couldn’t find an order with that number and email. Check both and try again.');
  }
  return json({ order: publicOrder(order) });
}

// ---------------------------------------------------------------- support, returns, feedback

async function newMessage(ctx: Ctx) {
  const input = await body<Partial<Message>>(ctx.request);
  const topic = (input?.topic && input.topic in MESSAGE_TOPICS ? input.topic : 'other') as MessageTopic;
  const email = clean(input?.email, 200).toLowerCase();
  const message = clean(input?.message, 4000);
  if (!EMAIL.test(email)) return fail(400, 'Enter a valid email address.');
  if (message.length < 5) return fail(400, 'Please write a little more so we can help.');
  // Simple flood guard: 5 messages per email per hour.
  const recent = (await ctx.store!.list<Message>('messages')).filter((item) => item.email === email && Date.parse(item.createdAt) > Date.now() - 3_600_000);
  if (recent.length >= 5) return fail(429, 'Thanks, we’ve got your messages. We’ll reply soon.');
  const rating = Number(input?.rating);
  const item: Message = {
    id: randomToken(9), createdAt: now(), topic, name: clean(input?.name, 120), email,
    orderNumber: clean(input?.orderNumber, 20).toUpperCase() || undefined, message,
    rating: topic === 'feedback' && rating >= 1 && rating <= 5 ? Math.round(rating) : undefined, status: 'new',
  };
  await ctx.store!.put('messages', item.id, item);
  await notifyAdmins(ctx, `New message: ${MESSAGE_TOPICS[topic]}${item.orderNumber ? ` (${item.orderNumber})` : ''}`,
    `From ${item.name || item.email} (${item.email})${item.rating ? `, rating ${item.rating} of 5` : ''}:\n\n${message.slice(0, 1500)}`, 'admin-message');
  return json({ ok: true });
}

// ---------------------------------------------------------------- uploads

const UPLOAD_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const UPLOAD_MAX = 1_400_000; // bytes, after decoding

// A customer's finished design at print size, sent when they add it to the bag. It's linked
// to the order when they check out; ones never ordered are removed after 7 days.
async function upload(ctx: Ctx) {
  if (!ctx.store || !ctx.files) return fail(503, 'Uploads aren’t set up yet.', 'no-files');
  const input = await body<{ dataUrl?: string }>(ctx.request);
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(input?.dataUrl || '');
  if (!match) return fail(400, 'Send a JPEG, PNG or WebP image.');
  const bytes = Uint8Array.from(atob(match[2]), (char) => char.charCodeAt(0));
  if (bytes.length > UPLOAD_MAX) return fail(413, 'That design file is too large.');
  // Check the file really is the image type it says (its first bytes).
  const magic = { 'image/jpeg': [0xff, 0xd8, 0xff], 'image/png': [0x89, 0x50, 0x4e, 0x47], 'image/webp': [0x52, 0x49, 0x46, 0x46] }[match[1]]!;
  if (!magic.every((byte, index) => bytes[index] === byte)) return fail(400, 'That file isn’t a valid image.');
  // Flood guard: at most 60 files waiting for an order in any hour.
  const waiting = (await ctx.store.list<UploadRecord>('uploads')).filter((item) => !item.orderNumber && Date.parse(item.createdAt) > Date.now() - 3_600_000);
  if (waiting.length >= 60) return fail(429, 'Too many uploads right now. Please try again in a little while.');
  const record: UploadRecord = { id: randomToken(16), createdAt: now(), type: match[1], bytes: bytes.length };
  await ctx.files.put(record.id, bytes, record.type);
  await ctx.store.put('uploads', record.id, record);
  return json({ id: record.id });
}

// ---------------------------------------------------------------- admin

const ORDER_FLOW: OrderStatus[] = ['paid', 'in-production', 'shipped', 'delivered', 'cancelled', 'refunded'];

async function admin(ctx: Ctx, route: string, method: string) {
  const store = ctx.store!;
  const [section, id] = route.split('/');
  if (id !== undefined && !/^[A-Za-z0-9_-]{1,40}$/.test(id)) return fail(404, 'Not found.');

  if (section === 'overview' && method === 'GET') {
    await cleanUp(ctx);
    const [orders, customers, messages] = await Promise.all([
      store.list<Order>('orders'), store.list<Customer>('customers'), store.list<Message>('messages'),
    ]);
    const since = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
    const placed = orders.filter((order) => order.status !== 'awaiting-payment');
    const paidStatuses: OrderStatus[] = ['paid', 'in-production', 'shipped', 'delivered'];
    return json({
      orders30: placed.filter((order) => order.createdAt > since(30)).length,
      revenue30: placed.filter((order) => order.createdAt > since(30) && !order.practice && paidStatuses.includes(order.status)).reduce((sum, order) => sum + order.total, 0),
      toFulfil: placed.filter((order) => order.status === 'paid' || order.status === 'in-production').length,
      practice: placed.filter((order) => order.practice).length,
      customers: customers.length,
      newCustomers30: customers.filter((customer) => customer.createdAt > since(30)).length,
      openMessages: messages.filter((message) => message.status !== 'closed').length,
      views7: await pageViewsSince(store, since(7).slice(0, 10)),
      recentOrders: placed.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5),
      attention: { ...needsAttention(placed, messages), lowStock: lowStock(await productSettings(store)) },
      health: health(ctx),
    });
  }

  if (section === 'orders' && method === 'GET') {
    const orders = (await store.list<Order>('orders')).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return json({ orders, statuses: ORDER_STATUS_LABELS });
  }
  if (section === 'orders' && id === 'bulk' && method === 'POST') {
    const input = await body<{ numbers?: string[]; status?: OrderStatus; notify?: boolean }>(ctx.request);
    const numbers = Array.isArray(input?.numbers) ? input.numbers.filter((item) => typeof item === 'string').slice(0, 100) : [];
    if (!numbers.length || !input?.status) return fail(400, 'Choose orders and a status.');
    const results: { number: string; ok: boolean; error?: string; notified?: boolean; order?: Order }[] = [];
    for (const number of numbers) {
      const order = await store.get<Order>('orders', number);
      if (!order) { results.push({ number, ok: false, error: 'Not found' }); continue; }
      const result = await updateOrder(ctx, order, { status: input.status, notify: input.notify });
      results.push('error' in result ? { number, ok: false, error: result.error } : { number, ok: true, notified: result.notified, order: result.order });
    }
    return json({ results });
  }
  if (section === 'orders' && id && method === 'PATCH') {
    const order = await store.get<Order>('orders', id);
    if (!order) return fail(404, 'Order not found.');
    const result = await updateOrder(ctx, order, (await body(ctx.request)) || {});
    return 'error' in result ? fail(400, result.error) : json(result);
  }
  if (section === 'refund' && id && method === 'POST') {
    const order = await store.get<Order>('orders', id);
    if (!order) return fail(404, 'Order not found.');
    const input = await body<{ amount?: number; cancel?: boolean; notify?: boolean; reason?: string }>(ctx.request);
    return refundOrder(ctx, order, Math.round(Number(input?.amount)), Boolean(input?.cancel), input?.notify !== false, clean(input?.reason, 200));
  }
  if (section === 'print-file' && id && method === 'GET') {
    const record = await store.get<UploadRecord>('uploads', id);
    const file = record && ctx.files ? await ctx.files.get(id) : undefined;
    if (!record || !file) return fail(404, 'File not found.');
    const extension = UPLOAD_TYPES[record.type] || 'bin';
    return new Response(file.data as unknown as BodyInit, { headers: {
      'Content-Type': record.type, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `attachment; filename="${record.orderNumber || 'design'}-${id.slice(0, 6)}.${extension}"`,
    } });
  }

  if (section === 'customer' && !id && method === 'GET') {
    const email = clean(ctx.url.searchParams.get('email'), 200).toLowerCase();
    const customer = await store.get<Customer>('customers', email);
    const orders = (await store.list<Order>('orders')).filter((order) => order.email === email && order.status !== 'awaiting-payment').sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const messages = (await store.list<Message>('messages')).filter((message) => message.email === email).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (!customer && !orders.length && !messages.length) return fail(404, 'Customer not found.');
    const deleted = !customer && orders.length > 0 && orders.every((order) => order.customerDeleted);
    return json({ customer: customer || { email, createdAt: orders[orders.length - 1]?.createdAt || now() }, isAdmin: adminEmails(ctx.env).includes(email), deleted, orders, messages });
  }
  if (section === 'customer' && id === 'note' && method === 'POST') {
    const input = await body<{ email?: string; note?: string }>(ctx.request);
    const email = clean(input?.email, 200).toLowerCase();
    if (!(await store.get<Customer>('customers', email))) return fail(404, 'Customer not found.');
    const customer = await upsertCustomer(store, email, { adminNote: clean(input?.note, 2000) || undefined });
    await audit(ctx, 'Customer note', email);
    return json({ customer });
  }
  if (section === 'customer' && id === 'delete' && method === 'POST') {
    const input = await body<{ email?: string; confirm?: string }>(ctx.request);
    const email = clean(input?.email, 200).toLowerCase();
    if (!EMAIL.test(email) || clean(input?.confirm, 200).toLowerCase() !== email) return fail(400, 'Type the customer’s email to confirm.');
    if (adminEmails(ctx.env).includes(email)) return fail(400, 'This is an admin email. Remove it from SJT_ADMIN_EMAILS first.');
    return json(await deleteCustomer(ctx, email));
  }
  if (section === 'customers' && method === 'GET') {
    const [customers, orders] = await Promise.all([store.list<Customer>('customers'), store.list<Order>('orders')]);
    const admins = adminEmails(ctx.env);
    return json({
      customers: customers.map((customer) => {
        const theirs = orders.filter((order) => order.email === customer.email && order.status !== 'awaiting-payment');
        return {
          ...customer, isAdmin: admins.includes(customer.email), orderCount: theirs.length,
          spent: theirs.filter((order) => !order.practice && ['paid', 'in-production', 'shipped', 'delivered'].includes(order.status)).reduce((sum, order) => sum + order.total, 0),
          lastOrderAt: theirs.map((order) => order.createdAt).sort().reverse()[0],
        };
      }).sort((a, b) => (b.lastOrderAt || b.createdAt).localeCompare(a.lastOrderAt || a.createdAt)),
    });
  }

  if (section === 'products' && method === 'GET') {
    const settings = await productSettings(store);
    return json({ products: products.filter((item) => item.details).map((item) => ({ id: item.id, name: item.name, category: item.category, stage: item.stage, ...settingFor(item.id, settings) })) });
  }
  if (section === 'products' && id && method === 'PATCH') {
    if (!products.some((item) => item.id === id && item.details)) return fail(404, 'Product not found.');
    const input = await body<{ status?: ProductStatus; price?: number; stock?: number | null; optionStock?: OptionStock | null }>(ctx.request);
    const status = input?.status && ['available', 'coming-soon', 'hidden'].includes(input.status) ? input.status : undefined;
    const price = Number(input?.price);
    if (!status) return fail(400, 'Choose available, coming soon or hidden.');
    // The gift set has no price of its own (it costs what its items cost).
    if (status === 'available' && id !== GIFT_SET_ID && !(price >= 100 && price <= 100_000)) return fail(400, 'Set a price between $1 and $1,000 to make it available.');
    const setting: ProductSetting = { status, price: price >= 100 && price <= 100_000 ? Math.round(price) : undefined };
    // Stock: a whole number from 0 to 100,000, or none (made to order). Per option: one of the
    // product's own options with fixed values, a count for each value.
    const count = (value: unknown) => { const n = Number(value); return Number.isInteger(n) && n >= 0 && n <= 100_000 ? n : undefined; };
    if (input?.optionStock) {
      const option = stockOptionNames(id).includes(input.optionStock.option) ? products.find((item) => item.id === id)?.details?.options.find((item) => item.name === input.optionStock!.option) : undefined;
      if (!option) return fail(400, 'Choose an option with fixed values to count stock by.');
      const counts: Record<string, number> = {};
      for (const value of option.values) {
        const n = count(input.optionStock.counts?.[value] ?? 0);
        if (n === undefined) return fail(400, `Stock for ${value} must be a whole number from 0 to 100,000.`);
        counts[value] = n;
      }
      setting.optionStock = { option: option.name, counts };
    } else if (input?.stock !== undefined && input.stock !== null) {
      const n = count(input.stock);
      if (n === undefined) return fail(400, 'Stock must be a whole number from 0 to 100,000, or made to order.');
      setting.stock = n;
    }
    const before = await store.get<ProductSetting>('productSettings', id);
    await store.put('productSettings', id, { id, ...setting });
    const stockText = (item?: ProductSetting) => item?.optionStock ? `stock by ${item.optionStock.option}: ${Object.entries(item.optionStock.counts).map(([value, n]) => `${value} ${n}`).join(', ')}` : typeof item?.stock === 'number' ? `stock ${item.stock}` : 'made to order';
    await audit(ctx, 'Product', id, `${status}${setting.price ? `, ${money(setting.price)}` : ''}, ${stockText(setting)}${stockText(before) !== stockText(setting) ? ` (was ${stockText(before)})` : ''}`);
    return json({ product: { id, ...setting } });
  }

  if (section === 'messages' && method === 'GET') {
    return json({ messages: (await store.list<Message>('messages')).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), topics: MESSAGE_TOPICS });
  }
  if (section === 'messages' && id && method === 'PATCH') {
    const message = await store.get<Message>('messages', id);
    if (!message) return fail(404, 'Message not found.');
    const input = await body<{ status?: Message['status']; adminNote?: string }>(ctx.request);
    const next = { ...message };
    if (input?.status && ['new', 'open', 'closed'].includes(input.status)) next.status = input.status;
    if (input?.adminNote !== undefined) next.adminNote = clean(input.adminNote, 2000);
    await store.put('messages', id, next);
    if (next.status !== message.status) await audit(ctx, 'Message', message.email, `${message.status} → ${next.status}`);
    return json({ message: next });
  }
  if (section === 'reply' && id && method === 'POST') {
    const message = await store.get<Message>('messages', id);
    if (!message) return fail(404, 'Message not found.');
    const input = await body<{ text?: string; close?: boolean }>(ctx.request);
    const text = clean(input?.text, 6000);
    if (text.length < 2) return fail(400, 'Write a reply first.');
    const subject = `Re: ${MESSAGE_TOPICS[message.topic]}${message.orderNumber ? ` (${message.orderNumber})` : ''}`;
    const quoted = message.message.split('\n').slice(0, 12).map((line) => `> ${line}`).join('\n');
    const result = await deliver(ctx, message.email, subject, `Hello ${message.name || ''},\n\n${text}\n\nYou can see this conversation in your SJT account: ${ctx.url.origin}/account${SIGNATURE}\n\nYou wrote on ${message.createdAt.slice(0, 10)}:\n${quoted}`.replace('Hello ,', 'Hello,'), 'reply');
    if (result === 'failed') return fail(502, 'The email couldn’t be sent, so the reply wasn’t saved. Try again.');
    const next: Message = { ...message, status: input?.close ? 'closed' : 'open', replies: [...(message.replies || []), { at: now(), by: ctx.admin!, text, emailed: result === 'sent' }] };
    await store.put('messages', id, next);
    await audit(ctx, 'Reply', message.email, subject);
    return json({ message: next, emailed: result });
  }
  if (section === 'emails' && method === 'GET') {
    const emails = (await store.list<EmailRecord>('emails')).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 200);
    return json({ emails, preview: !emailConfigured(ctx.env) && ctx.env.SJT_DEV_LOGIN_LINKS === 'true' });
  }
  if (section === 'activity' && method === 'GET') {
    return json({ entries: (await store.list<AuditEntry>('audit')).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 300) });
  }

  if (section === 'traffic' && method === 'GET') {
    // ?from=2026-12-01&to=2026-12-31 (at most 400 days); the last 30 days if left out.
    const today = now().slice(0, 10);
    const to = isDate(ctx.url.searchParams.get('to')) ? ctx.url.searchParams.get('to')! : today;
    const from = isDate(ctx.url.searchParams.get('from')) ? ctx.url.searchParams.get('from')! : new Date(Date.parse(to) - 29 * 86_400_000).toISOString().slice(0, 10);
    if (from > to) return fail(400, 'The start date is after the end date.');
    if (Date.parse(to) - Date.parse(from) > (KEEP_DAYS - 1) * 86_400_000) return fail(400, `Choose ${KEEP_DAYS} days or fewer.`);
    return json(await trafficReport(store, from, to));
  }

  if (section === 'recipes') return recipeRoute(ctx, id, method);
  if (section === 'tasks') return taskRoute(ctx, id, method);
  if (section === 'health' && method === 'GET') return json(health(ctx));

  return fail(404, 'Not found.');
}

type OrderChange = { status?: OrderStatus; tracking?: { carrier?: string; number?: string; url?: string }; adminNote?: string; notify?: boolean };

async function updateOrder(ctx: Ctx, order: Order, input: OrderChange): Promise<{ order: Order; notified: boolean } | { error: string }> {
  const time = now();
  const next: Order = { ...order, updatedAt: time };
  const changes: string[] = [];
  if (input.adminNote !== undefined && clean(input.adminNote, 2000) !== (order.adminNote || '')) { next.adminNote = clean(input.adminNote, 2000); changes.push('note'); }
  if (input.tracking) {
    const url = clean(input.tracking.url, 300);
    next.tracking = { carrier: clean(input.tracking.carrier, 60), number: clean(input.tracking.number, 80), url: /^https:\/\//.test(url) ? url : undefined };
    if (next.tracking.number !== order.tracking?.number) changes.push(`tracking ${next.tracking.carrier} ${next.tracking.number}`.trim());
  }
  let notified = false;
  if (input.status && input.status !== order.status) {
    if (!ORDER_FLOW.includes(input.status) || order.status === 'awaiting-payment') return { error: 'That status change isn’t allowed for this order.' };
    if (input.status === 'refunded' && !order.practice && order.paymentId && (order.refunded || 0) < order.total) return { error: 'Use Refund to send the money back first; the order is marked refunded when it’s done.' };
    next.status = input.status;
    next.events = [...order.events, { at: time, status: input.status }];
    changes.push(`${ORDER_STATUS_LABELS[order.status]} → ${ORDER_STATUS_LABELS[input.status]}`);
    if (input.notify && ['in-production', 'shipped', 'delivered', 'cancelled', 'refunded'].includes(input.status)) {
      const tracking = next.tracking?.number ? `\nTracking: ${next.tracking.carrier} ${next.tracking.number}${next.tracking.url ? `\n${next.tracking.url}` : ''}` : '';
      const lead = { 'in-production': 'We’ve started making your order.', shipped: 'Your order is on its way.', delivered: 'Your order has been delivered. We hope you love it.', cancelled: 'Your order has been cancelled.', refunded: 'Your order has been refunded.' }[input.status as 'shipped'];
      notified = (await deliver(ctx, order.email, `Your SJT order ${order.number}: ${ORDER_STATUS_LABELS[input.status].toLowerCase()}`,
        `Hello ${order.delivery.firstName},\n\n${lead}\n\nOrder ${order.number} is now: ${ORDER_STATUS_LABELS[input.status]}.${tracking}\n\nSee your order at ${ctx.url.origin}/order-status${SIGNATURE}`, `status-${input.status}`)) !== 'failed';
    }
  }
  const saved = ['cancelled', 'refunded'].includes(next.status) ? await returnStock(ctx, next) : next;
  await ctx.store!.put('orders', order.number, saved);
  if (changes.length) await audit(ctx, 'Order', order.number, changes.join('; ') + (notified ? '; customer emailed' : ''));
  return { order: saved, notified };
}

// Sends money back through Stripe (or, for a practice order, just records it), then updates
// the order: fully refunded orders become "Refunded" (or "Cancelled" if asked, before shipping).
async function refundOrder(ctx: Ctx, order: Order, amount: number, cancel: boolean, notify: boolean, reason: string) {
  const remaining = order.total - (order.refunded || 0);
  if (order.status === 'awaiting-payment') return fail(400, 'This order hasn’t been paid.');
  if (!(amount >= 1 && amount <= remaining)) return fail(400, `Enter an amount up to ${money(remaining)}.`);
  let stripeId: string | undefined;
  if (!order.practice) {
    if (!order.paymentId || stripeMode(ctx.env) === 'none') return fail(400, 'This order has no Stripe payment to refund.');
    if (order.testMode !== (stripeMode(ctx.env) === 'test')) return fail(400, 'This payment was made in a different Stripe mode. Refund it in the Stripe dashboard.');
    const refund = await createStripeRefund(ctx.env, order.paymentId, amount, order.number);
    if ('error' in refund) return fail(502, refund.error!);
    stripeId = refund.id;
  }
  const time = now();
  const refunded = (order.refunded || 0) + amount;
  const full = refunded >= order.total;
  const status: OrderStatus = full ? (cancel && !['shipped', 'delivered'].includes(order.status) ? 'cancelled' : 'refunded') : order.status;
  const refundedOrder: Order = {
    ...order, updatedAt: time, refunded, status,
    refunds: [...(order.refunds || []), { at: time, amount, by: ctx.admin!, ...(stripeId ? { stripeId } : {}), ...(reason ? { reason } : {}) }],
    events: [...order.events, { at: time, status, note: full ? `Refunded ${money(amount)}` : `Partly refunded: ${money(amount)}` }],
  };
  const next = full ? await returnStock(ctx, refundedOrder) : refundedOrder;
  await ctx.store!.put('orders', order.number, next);
  await audit(ctx, 'Refund', order.number, `${money(amount)}${order.practice ? ' (practice, no money moved)' : ''}${reason ? ` · ${reason}` : ''}`);
  let notified = false;
  if (notify) {
    notified = (await deliver(ctx, order.email, `Your SJT order ${order.number}: refund of ${money(amount)}`,
      `Hello ${order.delivery.firstName},\n\nWe’ve refunded ${money(amount)} for order ${order.number}${full ? '' : ` (${money(order.total - refunded)} of the order wasn’t refunded)`}.${status === 'cancelled' ? ' The order has been cancelled.' : ''}\n\nThe money goes back to the card you paid with. Banks usually take 5–10 business days to show it.${reason ? `\n\nReason: ${reason}` : ''}${SIGNATURE}`, 'refund')) !== 'failed';
  }
  return json({ order: next, notified });
}

// Products on sale with 3 or fewer left (or oversold, below zero).
const LOW_STOCK = 3;
function lowStock(settings: ProductSettings) {
  const list: { id: string; name: string; left: number }[] = [];
  for (const product of products.filter((item) => item.details)) {
    const setting = settingFor(product.id, settings);
    if (setting.status !== 'available') continue;
    if (setting.optionStock) Object.entries(setting.optionStock.counts).forEach(([value, left]) => { if (left <= LOW_STOCK) list.push({ id: product.id, name: `${product.name} (${value})`, left }); });
    else if (typeof setting.stock === 'number' && setting.stock <= LOW_STOCK) list.push({ id: product.id, name: product.name, left: setting.stock });
  }
  return list.sort((a, b) => a.left - b.left);
}

// ---------------------------------------------------------------- launch board

// Which starting tasks a board has already been given (so deleted ones don't come back).
type SeedRecord = { at: string; version?: number; ids?: string[]; changedAt?: string; lastAdded?: string[] };
const SEED_VERSION = 2;
// The first punch list (boards started before seeding was tracked by id).
const OLD_SEED_IDS = new Set(['built-blog', 'built-nearby', 'built-shop', 'built-accounts', 'built-admin', 'built-stock', 'p1-account', 'p1-login', 'p1-d1', 'p1-r2', 'p1-admin', 'p2-store', 'p2-safe', 'p2-test',
  'p3-domain', 'p3-email', 'p3-stripe', 'p3-webhook', 'p3-abuse', 'p3-headers', 'p3-github', 'p3-mapbox', 'p4-policies', 'p4-products', 'p4-photos', 'p4-drafts', 'p4-preview', 'p4-testpass', 'p4-live', 'p5-pwa', 'p5-keys', 'p5-api', 'p5-push', 'p5-plan']);

const STATUS_NAMES = Object.fromEntries(TASK_STATUSES) as Record<string, string>;

// Checks the fields a person can set on a task. Missing fields keep their current value.
function taskFields(input: Partial<Task> | null, current?: Task): Partial<Task> | string {
  const text = (value: unknown, max: number) => typeof value === 'string' ? value.replace(/\r/g, '').trim().slice(0, max) : undefined;
  const out: Partial<Task> = {};
  if (input?.title !== undefined) { const title = text(input.title, 140); if (!title) return 'Give the task a title.'; out.title = title; }
  else if (!current) return 'Give the task a title.';
  if (input?.milestone !== undefined) { if (!MILESTONES.some((item) => item.id === input.milestone)) return 'Choose a milestone.'; out.milestone = input.milestone; }
  if (input?.status !== undefined) { if (!(input.status in STATUS_NAMES)) return 'Choose a status.'; out.status = input.status; }
  if (input?.area !== undefined) { if (!AREAS.some(([key]) => key === input.area)) return 'Choose blog, shop or both.'; out.area = input.area; }
  if (input?.owner !== undefined) out.owner = text(input.owner, 40) || 'Unassigned';
  if (input?.priority !== undefined) out.priority = input.priority === 'high' ? 'high' : 'normal';
  if (input?.launchBlocker !== undefined) out.launchBlocker = input.launchBlocker === true;
  if (input?.waitingOn !== undefined) out.waitingOn = text(input.waitingOn, 200) || undefined;
  if (input?.notes !== undefined) out.notes = text(input.notes, 2000) || undefined;
  if (input?.order !== undefined) { const order = Number(input.order); if (Number.isFinite(order)) out.order = order; }
  return out;
}

async function taskRoute(ctx: Ctx, id: string | undefined, method: string) {
  const store = ctx.store!;
  if (id !== undefined && !/^[A-Za-z0-9_-]{1,40}$/.test(id)) return fail(404, 'Not found.');
  const time = now();
  if (!id && method === 'GET') {
    // The board starts with the punch list (content/launch-plan.ts). When that list gains tasks
    // later, they're added once; starting tasks nobody has edited yet are refreshed; edited ones
    // keep their changes; deleted ones don't come back. Claimed in one step, so two people
    // opening the board together don't both do it.
    const seed = seedTasks(time);
    let added: string[] = [];
    await store.update<SeedRecord>('meta', 'tasksSeeded', (record) => {
      const known = new Set(record?.ids || (record ? seed.map((task) => task.id).filter((taskId) => seedArea(taskId) && OLD_SEED_IDS.has(taskId)) : []));
      added = seed.map((task) => task.id).filter((taskId) => !known.has(taskId));
      return added.length || !record?.ids ? { at: record?.at || time, version: SEED_VERSION, ids: [...known, ...added], changedAt: time, lastAdded: added } : undefined;
    });
    // Just added by another request that may still be writing them: add any not there yet too.
    const record = await store.get<SeedRecord>('meta', 'tasksSeeded');
    if (!added.length && record?.changedAt && Date.now() - Date.parse(record.changedAt) < 15_000) added = record.lastAdded || [];
    for (const task of seed) {
      if (added.includes(task.id)) await store.update<Task>('tasks', task.id, (current) => current ? undefined : task);
      else await store.update<Task>('tasks', task.id, (current) => current && current.updatedBy === 'system' && (current.title !== task.title || current.area !== task.area || current.launchBlocker !== task.launchBlocker || current.notes !== task.notes || current.milestone !== task.milestone)
        ? { ...task, status: current.status, order: current.order, createdAt: current.createdAt, updatedAt: current.updatedAt } : undefined);
    }
    const tasks = (await store.list<Task>('tasks')).map((task) => task.area ? task : { ...task, area: seedArea(task.id) || 'both' });
    return json({ tasks });
  }
  if (!id && method === 'POST') {
    const fields = taskFields(await body<Partial<Task>>(ctx.request));
    if (typeof fields === 'string') return fail(400, fields);
    if ((await store.list<Task>('tasks')).length >= 500) return fail(400, 'The board is full (500 tasks). Delete some done ones first.');
    const task: Task = { milestone: 'p3', area: 'both', status: 'todo', owner: 'Unassigned', priority: 'normal', launchBlocker: false, order: Date.now(), ...fields, title: fields.title!, id: randomToken(8), createdAt: time, updatedAt: time, updatedBy: ctx.admin! };
    await store.put('tasks', task.id, task);
    await audit(ctx, 'Task added', task.title, STATUS_NAMES[task.status]);
    return json({ task });
  }
  if (id && method === 'PATCH') {
    let before: Task | undefined;
    let problem: string | undefined;
    const input = await body<Partial<Task>>(ctx.request);
    const task = await store.update<Task>('tasks', id, (current) => {
      before = current;
      if (!current) return undefined;
      const fields = taskFields(input, current);
      if (typeof fields === 'string') { problem = fields; return undefined; }
      const next = { ...current, ...fields, updatedAt: time, updatedBy: ctx.admin! };
      if (next.status !== 'blocked' && input?.waitingOn === undefined) delete next.waitingOn;
      return next;
    });
    if (problem) return fail(400, problem);
    if (!task || !before) return fail(404, 'Task not found.');
    if (before.status !== task.status) await audit(ctx, 'Task', task.title, `${STATUS_NAMES[before.status]} → ${STATUS_NAMES[task.status]}`);
    return json({ task });
  }
  if (id && method === 'DELETE') {
    const task = await store.get<Task>('tasks', id);
    if (!task) return fail(404, 'Task not found.');
    await store.remove('tasks', id);
    await audit(ctx, 'Task deleted', task.title);
    return json({ ok: true });
  }
  return fail(405, 'Not allowed.');
}

// ---------------------------------------------------------------- recipe editor

// Recipes are addressed by file name without ".md" (for example 01-sunrise).
async function recipeRoute(ctx: Ctx, stem: string | undefined, method: string) {
  const source = ctx.recipes;
  if (!source) return fail(503, 'Recipe editing isn’t set up on this server. See docs/ACCOUNTS-AND-ADMIN.md.', 'no-recipes');
  try {
    if (!stem && method === 'GET') {
      const files = await source.list();
      const recipes = files.map(({ file, source: text }) => {
        try {
          const recipe = parseRecipe(file, text);
          return { file, id: recipe.id, slug: recipe.slug, keyword: recipe.keyword, title: recipe.title, type: recipe.type, goal: recipe.goal, image: recipe.image, draft: recipe.draft };
        } catch (error) {
          return { file, id: file.replace(/\.md$/, ''), title: file, error: (error as Error).message, draft: true };
        }
      }).sort((a, b) => a.file.localeCompare(b.file, 'en', { numeric: true }));
      return json({ source: source.kind, live: source.live, recipes });
    }
    const file = `${stem}.md`;
    if (!stem || !FILE_NAME.test(file)) return fail(404, 'Not found.');
    if (method === 'GET') {
      const found = await source.get(file);
      return found ? json(found) : fail(404, 'Recipe not found.');
    }
    if (method === 'POST') {
      const input = await body<{ source?: string; sha?: string; create?: boolean }>(ctx.request);
      const text = typeof input?.source === 'string' ? input.source.replace(/\r\n/g, '\n') : '';
      if (!text || text.length > 60_000) return fail(400, 'The recipe is empty or too long.');
      let recipe;
      try { recipe = parseRecipe(file, text); } catch (error) { return fail(400, (error as Error).message); }
      if (!recipeImageOk(recipe.image)) return fail(400, 'The photo must be a web address starting with https:// or a file in public/ starting with /.');
      // Web addresses must be unique: a recipe's own address (slug) and its old one (the name
      // after the number, which redirects) can't be another recipe's.
      const mine = new Set([recipe.slug, recipe.id]);
      for (const item of await source.list()) {
        if (item.file === file) continue;
        let theirs = [item.file.match(FILE_NAME)?.[2] || ''];
        try { const other = parseRecipe(item.file, item.source); theirs = [other.slug, other.id]; } catch { /* a broken file keeps its name */ }
        const taken = theirs.find((address) => mine.has(address));
        if (taken) return fail(409, `The address /blog/${taken} is already used by ${item.file}. Choose another web address.`);
      }
      const before = input?.create ? undefined : await source.get(file);
      const wasDraft = (() => { try { return before ? parseRecipe(file, before.source).draft : true; } catch { return true; } })();
      const action = input?.create ? 'Created' : recipe.draft ? (wasDraft ? 'Edited draft' : 'Unpublished') : wasDraft ? 'Published' : 'Edited';
      // The commit message is public (the repository is public): no names or emails in it.
      const saved = await source.put(file, text, { sha: input?.sha, create: Boolean(input?.create), message: `Recipe: ${action.toLowerCase()} “${recipe.title}” (from SJT admin)` });
      await audit(ctx, 'Recipe', file, `${action}${source.live ? ', committed to GitHub' : ''}`);
      return json({ file, sha: saved.sha, recipe: { id: recipe.id, title: recipe.title, draft: recipe.draft }, live: source.live });
    }
    return fail(405, 'Not allowed.');
  } catch (error) {
    if (error instanceof RecipeConflict) return fail(409, error.message);
    console.error('[sjt recipes]', error);
    return fail(502, 'Couldn’t reach where recipes are kept. Please try again.');
  }
}

// What needs doing: shown at the top of the admin overview.
function needsAttention(orders: Order[], messages: Message[]) {
  const ago = (iso: string) => Date.now() - Date.parse(iso);
  const hours = 3_600_000;
  const lastPaid = (order: Order) => [...order.events].reverse().find((event) => event.status === 'paid')?.at || order.createdAt;
  return {
    waiting: orders.filter((order) => order.status === 'paid' && ago(lastPaid(order)) > 48 * hours).map((order) => ({ number: order.number, since: lastPaid(order), name: `${order.delivery.firstName} ${order.delivery.lastName}` })),
    noTracking: orders.filter((order) => order.status === 'shipped' && !order.tracking?.number).map((order) => ({ number: order.number, name: `${order.delivery.firstName} ${order.delivery.lastName}` })),
    missingFiles: orders.filter((order) => ['paid', 'in-production'].includes(order.status) && order.lines.some((line) => line.usesOwnImages && !line.printFileId)).map((order) => ({ number: order.number, name: `${order.delivery.firstName} ${order.delivery.lastName}` })),
    unanswered: messages.filter((message) => message.status !== 'closed' && !message.replies?.length && ago(message.createdAt) > 24 * hours).map((message) => ({ id: message.id, since: message.createdAt, name: message.name || message.email, topic: MESSAGE_TOPICS[message.topic] })),
  };
}

// Housekeeping, at most once an hour (run when admin opens the overview): checkouts never
// paid for after 3 days, design files never ordered after 7 days, expired sign-ins.
async function cleanUp(ctx: Ctx) {
  const store = ctx.store!;
  // Claimed in one step, so two admins opening the overview together don't both clean up.
  const claimed = await store.update<{ at: string }>('meta', 'cleanup', (last) => last && Date.now() - Date.parse(last.at) < 3_600_000 ? undefined : { at: now() });
  if (!claimed) return;
  const older = (iso: string, days: number) => Date.now() - Date.parse(iso) > days * 86_400_000;
  let abandoned = 0, files = 0;
  for (const order of await store.list<Order>('orders')) {
    if (order.status === 'awaiting-payment' && older(order.createdAt, 3)) {
      // Stripe could still report it paid; check first when a key is set.
      if (order.paymentId && stripeMode(ctx.env) !== 'none' && (await stripePaymentStatus(ctx.env, order.paymentId)) !== 'requires_payment_method') continue;
      await store.remove('orders', order.number); abandoned += 1;
    }
  }
  for (const upload of await store.list<UploadRecord>('uploads')) {
    if (!upload.orderNumber && older(upload.createdAt, 7)) { await ctx.files?.remove(upload.id); await store.remove('uploads', upload.id); files += 1; }
  }
  for (const collection of ['sessions', 'loginTokens']) await removeWhere(store, collection, (item: { expiresAt: string }) => item.expiresAt < now());
  await pruneVisits(store);
  if (abandoned || files) await audit({ ...ctx, admin: 'system' }, 'Cleanup', 'store', `${abandoned} unpaid checkout${abandoned === 1 ? '' : 's'}, ${files} unused design file${files === 1 ? '' : 's'} removed`);
}

async function removeWhere<T>(store: Store, collection: string, test: (item: T) => boolean) {
  let removed = 0;
  for (const [key, item] of await store.entries<T>(collection)) if (test(item)) { await store.remove(collection, key); removed += 1; }
  return removed;
}

// A customer's request to delete their data. Their account, sign-ins, messages and emails go.
// Orders are kept as tax records (name, address, what was bought and paid), with the phone
// number, design files and design details removed.
async function deleteCustomer(ctx: Ctx, email: string) {
  const store = ctx.store!;
  let messages = 0, orders = 0, emails = 0;
  await store.remove('customers', email);
  for (const message of await store.list<Message>('messages')) if (message.email === email) { await store.remove('messages', message.id); messages += 1; }
  for (const record of await store.list<EmailRecord>('emails')) if (record.to === email) { await store.remove('emails', record.id); emails += 1; }
  for (const order of await store.list<Order>('orders')) {
    if (order.email !== email) continue;
    for (const line of order.lines) if (line.printFileId) { await ctx.files?.remove(line.printFileId); await store.remove('uploads', line.printFileId); }
    const { phone: _phone, ...delivery } = order.delivery;
    await store.put('orders', order.number, {
      ...order, delivery, customerDeleted: now(),
      lines: order.lines.map(({ spec: _s, thumb: _t, printFileId: _p, designNote, ...line }) => ({ ...line, ...(designNote ? { designNote: 'Custom design (details deleted at the customer’s request)' } : {}) })),
    });
    orders += 1;
  }
  const sessions = await removeWhere(store, 'sessions', (item: { email: string }) => item.email === email);
  await removeWhere(store, 'loginTokens', (item: { email: string }) => item.email === email);
  await audit(ctx, 'Deleted customer data', email, `${messages} message${messages === 1 ? '' : 's'}, ${emails} email record${emails === 1 ? '' : 's'}, ${sessions} sign-in${sessions === 1 ? '' : 's'} removed; ${orders} order${orders === 1 ? '' : 's'} kept as tax records`);
  return { ok: true, messages, emails, orders, sessions };
}

function health({ env, store, files, recipes }: Ctx) {
  return {
    store: store?.kind || 'None',
    files: files?.kind || 'None',
    recipes: recipes?.kind || 'None',
    stripe: stripeMode(env),
    email: emailConfigured(env),
    devLoginLinks: env.SJT_DEV_LOGIN_LINKS === 'true',
    adminCount: adminEmails(env).length,
    shopOpen: shopOpen(env),
  };
}
