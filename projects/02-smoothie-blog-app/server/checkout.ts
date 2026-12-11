// The one piece of SJT that runs on a server: it prices the order from the catalog and asks
// Stripe for a payment. Card details never come here; Stripe collects them on the page.
//
// Runs in two places with the same code:
//   - on your Mac, inside `npm run dev` (vite.config.ts)
//   - on Cloudflare Pages as /api/checkout/payment-intent (functions/api/checkout/payment-intent.ts)
//
// Needs STRIPE_SECRET_KEY (a test key, sk_test_…). Live keys are refused unless
// SJT_ALLOW_LIVE_PAYMENTS=true is also set, so real money can't be taken by accident.

import { CURRENCY, priceOrder, type OrderLineInput, type PricedOrder, type ShippingMethod } from '../content/shop-pricing';

export type CheckoutEnv = { STRIPE_SECRET_KEY?: string; SJT_ALLOW_LIVE_PAYMENTS?: string };

export type Delivery = {
  email: string; phone?: string; firstName: string; lastName: string;
  country: string; line1: string; line2?: string; city: string; region?: string; postcode?: string;
};

export type PaymentRequest = { orderNumber: string; delivery: Delivery; method: ShippingMethod; lines: (OrderLineInput & { note?: string })[] };
export type PaymentResponse = { clientSecret: string; order: PricedOrder; testMode: boolean };
type Result = { status: number; body: PaymentResponse | { error: string; code?: string } };

const clean = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

export async function createPayment(request: PaymentRequest, env: CheckoutEnv): Promise<Result> {
  const key = env.STRIPE_SECRET_KEY?.trim();
  if (!key) return { status: 503, body: { error: 'Payments aren’t connected yet.', code: 'not-configured' } };
  const testMode = key.startsWith('sk_test_') || key.startsWith('rk_test_');
  if (!testMode && env.SJT_ALLOW_LIVE_PAYMENTS !== 'true') {
    return { status: 503, body: { error: 'A live Stripe key is set but live payments aren’t switched on.', code: 'live-refused' } };
  }

  const d = request?.delivery || ({} as Delivery);
  const delivery = {
    email: clean(d.email, 200), phone: clean(d.phone, 40), firstName: clean(d.firstName, 80), lastName: clean(d.lastName, 80),
    country: clean(d.country, 2), line1: clean(d.line1, 200), line2: clean(d.line2, 200), city: clean(d.city, 100),
    region: clean(d.region, 100), postcode: clean(d.postcode, 20),
  };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(delivery.email)) return { status: 400, body: { error: 'Please check your email address.' } };
  if (!delivery.firstName || !delivery.lastName || !delivery.line1 || !delivery.city) return { status: 400, body: { error: 'Please fill in your name and address.' } };
  const orderNumber = clean(request?.orderNumber, 20);
  if (!/^SJT-[A-Z0-9]{6,12}$/.test(orderNumber)) return { status: 400, body: { error: 'Something went wrong. Please refresh and try again.' } };

  let order: PricedOrder;
  try {
    order = priceOrder(request.lines, delivery.country, request.method === 'express' ? 'express' : 'standard');
  } catch (error) {
    return { status: 400, body: { error: (error as Error).message } };
  }

  const params = new URLSearchParams({
    amount: String(order.total),
    currency: CURRENCY,
    'automatic_payment_methods[enabled]': 'true',
    receipt_email: delivery.email,
    description: `SJT order ${orderNumber}`,
    'shipping[name]': `${delivery.firstName} ${delivery.lastName}`,
    'shipping[address][line1]': delivery.line1,
    'shipping[address][city]': delivery.city,
    'shipping[address][country]': delivery.country,
    'metadata[order_number]': orderNumber,
    'metadata[shipping_method]': order.method,
    'metadata[subtotal_cents]': String(order.subtotal),
    'metadata[shipping_cents]': String(order.shipping),
  });
  if (delivery.line2) params.set('shipping[address][line2]', delivery.line2);
  if (delivery.region) params.set('shipping[address][state]', delivery.region);
  if (delivery.postcode) params.set('shipping[address][postal_code]', delivery.postcode);
  if (delivery.phone) params.set('shipping[phone]', delivery.phone);
  // What to make, for whoever fulfils the order (Stripe allows 500 characters per entry).
  order.lines.forEach((line, index) => {
    const choices = Object.entries(line.choices).map(([name, value]) => `${name}: ${value}`).join('; ');
    const note = clean(request.lines[index]?.note, 300);
    params.set(`metadata[item_${index + 1}]`, `${line.quantity}× ${line.name}${choices ? ` (${choices})` : ''}${note ? ` · Design: ${note}` : ''}`.slice(0, 500));
  });

  const response = await fetch('https://api.stripe.com/v1/payment_intents', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params,
  });
  const payload = await response.json().catch(() => ({})) as { client_secret?: string; error?: { message?: string } };
  if (!response.ok || !payload.client_secret) {
    return { status: 502, body: { error: payload.error?.message || 'Stripe didn’t accept the payment request. Please try again.' } };
  }
  return { status: 200, body: { clientSecret: payload.client_secret, order, testMode } };
}
