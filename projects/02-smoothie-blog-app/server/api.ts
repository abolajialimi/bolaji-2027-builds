// The SJT server: every /api/… address. Runs inside `npm run dev` on your Mac (vite.config.ts)
// and on Cloudflare Pages (functions/api/[[path]].ts), using standard web Request/Response.
//
//   Shop        POST /api/checkout/payment-intent, /confirm, /practice   GET /api/shop/products
//   Accounts    POST /api/auth/request   POST /api/auth/verify   GET /api/auth/me   POST /api/auth/logout
//               GET /api/account   PUT /api/account/profile   POST /api/orders/lookup
//   Forms       POST /api/messages        Traffic   POST /api/track
//   Admin       /api/admin/… (signed-in admins only: emails in SJT_ADMIN_EMAILS)
//
// Until launch, SJT_SHOP_OPEN is not 'true' and every customer address above answers
// "not open yet": only admins can sign in, so the shop can be prepared in admin.

import { products } from '../content/shop-catalog';
import { GIFT_SET_ID, settingFor, type ProductSetting, type ProductSettings, type ProductStatus } from '../content/shop-pricing';
import { checkOrder, createStripePayment, stripeMode, stripePaymentStatus, type CheckoutEnv, type CheckoutRequest } from './checkout';
import { emailConfigured, sendEmail, type EmailEnv } from './email';
import {
  MESSAGE_TOPICS, ORDER_STATUS_LABELS, publicOrder,
  type Customer, type LoginToken, type Message, type MessageTopic, type Order, type OrderStatus, type Session, type Store, type TrafficDay,
} from './types';

export type ApiEnv = CheckoutEnv & EmailEnv & {
  SJT_ADMIN_EMAILS?: string;
  SJT_DEV_LOGIN_LINKS?: string; // 'true' only in `npm run dev`: shows sign-in links on the page
  SJT_PRACTICE_ORDERS?: string; // 'true' only in `npm run dev`: saves practice orders (no payment)
  SJT_SHOP_OPEN?: string;       // 'true' opens the shop, accounts and support to customers (launch)
};

const shopOpen = (env: ApiEnv) => env.SJT_SHOP_OPEN === 'true';
// Customer addresses that stay closed until launch. Sign-in stays open for admins only.
const SHOP_ROUTES = ['/api/shop/', '/api/checkout/', '/api/orders/', '/api/messages', '/api/account'];

type Ctx = { request: Request; url: URL; env: ApiEnv; store?: Store };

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

const adminEmails = (env: ApiEnv) => (env.SJT_ADMIN_EMAILS || '').split(',').map((item) => item.trim().toLowerCase()).filter(Boolean);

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

// ---------------------------------------------------------------- router

export async function handleApi(request: Request, env: ApiEnv, store?: Store): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '');
  const method = request.method;
  const ctx: Ctx = { request, url, env, store };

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

    if (path.startsWith('/api/admin/')) {
      const email = await currentEmail(ctx);
      if (!email) return fail(401, 'Please sign in.');
      if (!adminEmails(env).includes(email)) return fail(403, 'This account isn’t an admin.');
      return admin(ctx, path.slice('/api/admin/'.length), method);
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
      return { ...line, designNote: clean(sent.note, 300) || undefined, spec: sent.spec, thumb, usesOwnImages: Boolean(sent.usesOwnImages) };
    }),
    subtotal: checked.order.subtotal, shipping: checked.order.shipping, total: checked.order.total, currency: 'usd',
    events: [{ at: time, status }],
  };
}

async function saveOrder(store: Store, order: Order, signedInAs?: string) {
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

async function confirmPayment({ request, env, store }: Ctx) {
  const input = await body<{ orderNumber?: string }>(request);
  if (!store) return json({ status: 'unknown' });
  const order = await store.get<Order>('orders', clean(input?.orderNumber, 20));
  if (!order?.paymentId || stripeMode(env) === 'none') return fail(404, 'Order not found.');
  if (order.status !== 'awaiting-payment') return json({ status: order.status });
  const stripeStatus = await stripePaymentStatus(env, order.paymentId);
  if (stripeStatus === 'succeeded') {
    const time = now();
    await store.put('orders', order.number, { ...order, status: 'paid', updatedAt: time, events: [...order.events, { at: time, status: 'paid' }] });
    return json({ status: 'paid' });
  }
  return json({ status: stripeStatus === 'processing' ? 'processing' : 'awaiting-payment' });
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
    await saveOrder(store, { ...orderFrom(checked, input, 'paid'), practice: true }, await currentEmail(ctx));
  }
  return json({ ok: true, order: checked.order });
}

// ---------------------------------------------------------------- traffic

// Counts a page view: the page and the referring site's name only. No cookies, no IP address,
// nothing that identifies the visitor.
async function track({ request, store }: Ctx) {
  if (!store) return new Response(null, { status: 204 });
  const input = await body<{ path?: string; ref?: string }>(request);
  const path = clean(input?.path, 120);
  if (!path.startsWith('/') || path.startsWith('/admin') || path.startsWith('/api')) return new Response(null, { status: 204 });
  let ref = '';
  try { ref = input?.ref ? new URL(input.ref).hostname.replace(/^www\./, '') : ''; } catch { /* not a web address */ }
  const date = now().slice(0, 10);
  const day = (await store.get<TrafficDay>('traffic', date)) || { date, total: 0, views: {}, refs: {} };
  day.total += 1;
  day.views[path] = (day.views[path] || 0) + 1;
  if (ref && ref !== new URL(request.url).hostname) day.refs[ref] = (day.refs[ref] || 0) + 1;
  await store.put('traffic', date, day);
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
  if (!shopOpen(env) && !adminEmails(env).includes(email)) return json({ ok: true });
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
  return json({ signedIn: true, email, isAdmin: adminEmails(ctx.env).includes(email) });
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
  const customer = await ctx.store!.get<Customer>('customers', email);
  const orders = (await ctx.store!.list<Order>('orders'))
    .filter((order) => order.email === email && order.status !== 'awaiting-payment')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(publicOrder);
  return json({ email, isAdmin: adminEmails(ctx.env).includes(email), customer: customer || { email }, orders });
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
  const customer = await upsertCustomer(ctx.store!, email, { name: clean(input?.name, 120) || undefined, address });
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
  return json({ ok: true });
}

// ---------------------------------------------------------------- admin

const ORDER_FLOW: OrderStatus[] = ['paid', 'in-production', 'shipped', 'delivered', 'cancelled', 'refunded'];

async function admin(ctx: Ctx, route: string, method: string) {
  const store = ctx.store!;
  const [section, id] = route.split('/');
  if (id !== undefined && !/^[A-Za-z0-9_-]{1,40}$/.test(id)) return fail(404, 'Not found.');

  if (section === 'overview' && method === 'GET') {
    const [orders, customers, messages, traffic] = await Promise.all([
      store.list<Order>('orders'), store.list<Customer>('customers'), store.list<Message>('messages'), store.list<TrafficDay>('traffic'),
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
      views7: traffic.filter((day) => day.date >= since(7).slice(0, 10)).reduce((sum, day) => sum + day.total, 0),
      recentOrders: placed.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5),
      health: health(ctx),
    });
  }

  if (section === 'orders' && method === 'GET') {
    const orders = (await store.list<Order>('orders')).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return json({ orders, statuses: ORDER_STATUS_LABELS });
  }
  if (section === 'orders' && id && method === 'PATCH') {
    const order = await store.get<Order>('orders', id);
    if (!order) return fail(404, 'Order not found.');
    const input = await body<{ status?: OrderStatus; tracking?: { carrier?: string; number?: string; url?: string }; adminNote?: string; notify?: boolean }>(ctx.request);
    const time = now();
    const next: Order = { ...order, updatedAt: time };
    if (input?.adminNote !== undefined) next.adminNote = clean(input.adminNote, 2000);
    if (input?.tracking) {
      const url = clean(input.tracking.url, 300);
      next.tracking = { carrier: clean(input.tracking.carrier, 60), number: clean(input.tracking.number, 80), url: /^https:\/\//.test(url) ? url : undefined };
    }
    let notified = false;
    if (input?.status && input.status !== order.status) {
      if (!ORDER_FLOW.includes(input.status) || order.status === 'awaiting-payment') return fail(400, 'That status change isn’t allowed for this order.');
      next.status = input.status;
      next.events = [...order.events, { at: time, status: input.status }];
      if (input.notify && ['shipped', 'delivered', 'cancelled', 'refunded'].includes(input.status)) {
        const tracking = next.tracking?.number ? `\nTracking: ${next.tracking.carrier} ${next.tracking.number}${next.tracking.url ? `\n${next.tracking.url}` : ''}` : '';
        notified = await sendEmail(ctx.env, order.email, `Your SJT order ${order.number}: ${ORDER_STATUS_LABELS[input.status].toLowerCase()}`,
          `Hello ${order.delivery.firstName},\n\nYour SJT order ${order.number} is now: ${ORDER_STATUS_LABELS[input.status]}.${tracking}\n\nSee your order at ${ctx.url.origin}/order-status\n\nSJT · Smoothies, Juices & Tea`);
      }
    }
    await store.put('orders', order.number, next);
    return json({ order: next, notified });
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
    const input = await body<{ status?: ProductStatus; price?: number }>(ctx.request);
    const status = input?.status && ['available', 'coming-soon', 'hidden'].includes(input.status) ? input.status : undefined;
    const price = Number(input?.price);
    if (!status) return fail(400, 'Choose available, coming soon or hidden.');
    // The gift set has no price of its own (it costs what its items cost).
    if (status === 'available' && id !== GIFT_SET_ID && !(price >= 100 && price <= 100_000)) return fail(400, 'Set a price between $1 and $1,000 to make it available.');
    const setting: ProductSetting = { status, price: price >= 100 && price <= 100_000 ? Math.round(price) : undefined };
    await store.put('productSettings', id, { id, ...setting });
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
    return json({ message: next });
  }

  if (section === 'traffic' && method === 'GET') {
    const days = (await store.list<TrafficDay>('traffic')).sort((a, b) => a.date.localeCompare(b.date)).slice(-60);
    return json({ days });
  }

  if (section === 'health' && method === 'GET') return json(health(ctx));

  return fail(404, 'Not found.');
}

function health({ env, store }: Ctx) {
  return {
    store: store?.kind || 'None',
    stripe: stripeMode(env),
    email: emailConfigured(env),
    devLoginLinks: env.SJT_DEV_LOGIN_LINKS === 'true',
    adminCount: adminEmails(env).length,
    shopOpen: shopOpen(env),
  };
}
