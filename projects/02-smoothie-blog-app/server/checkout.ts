// Checking an order and talking to Stripe. Card details never come here; Stripe collects
// them on the page. Prices are worked out here from content/shop-pricing.ts and the admin's
// product settings, so a price changed in the browser is ignored.
//
// Needs STRIPE_SECRET_KEY (a test key, sk_test_…). Live keys are refused unless
// SJT_ALLOW_LIVE_PAYMENTS=true is also set, so real money can't be taken by accident.

import { arrivalText, priceOrder, shippingRates, type OrderLineInput, type PricedOrder, type ProductSettings, type ShippingMethod } from '../content/shop-pricing';
import type { Delivery } from './types';

export type { Delivery } from './types';
export type CheckoutEnv = { STRIPE_SECRET_KEY?: string; SJT_ALLOW_LIVE_PAYMENTS?: string };

export type CheckoutLine = OrderLineInput & { note?: string; spec?: unknown; thumb?: string; usesOwnImages?: boolean; printFileId?: string };
export type CheckoutRequest = { orderNumber: string; delivery: Delivery; method: ShippingMethod; lines: CheckoutLine[] };
export type PaymentResponse = { clientSecret: string; order: PricedOrder; testMode: boolean };

export type StripeMode = 'none' | 'test' | 'live' | 'live-refused';
export function stripeMode(env: CheckoutEnv): StripeMode {
  const key = env.STRIPE_SECRET_KEY?.trim();
  if (!key) return 'none';
  if (key.startsWith('sk_test_') || key.startsWith('rk_test_')) return 'test';
  return env.SJT_ALLOW_LIVE_PAYMENTS === 'true' ? 'live' : 'live-refused';
}

const clean = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

export type CheckedOrder = { orderNumber: string; delivery: Delivery; order: PricedOrder; shippingLabel: string; arrival: string };

export function checkOrder(request: CheckoutRequest, settings?: ProductSettings): CheckedOrder | { error: string } {
  const d = request?.delivery || ({} as Delivery);
  const delivery: Delivery = {
    email: clean(d.email, 200).toLowerCase(), phone: clean(d.phone, 40), firstName: clean(d.firstName, 80), lastName: clean(d.lastName, 80),
    country: clean(d.country, 2), line1: clean(d.line1, 200), line2: clean(d.line2, 200), city: clean(d.city, 100),
    region: clean(d.region, 100), postcode: clean(d.postcode, 20),
  };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(delivery.email)) return { error: 'Please check your email address.' };
  if (!delivery.firstName || !delivery.lastName || !delivery.line1 || !delivery.city) return { error: 'Please fill in your name and address.' };
  const orderNumber = clean(request?.orderNumber, 20);
  if (!/^SJT-[A-Z0-9]{6,12}$/.test(orderNumber)) return { error: 'Something went wrong. Please refresh and try again.' };
  try {
    const order = priceOrder(request.lines, delivery.country, request.method === 'express' ? 'express' : 'standard', settings);
    const rate = shippingRates(order.country)[order.method]!;
    return { orderNumber, delivery, order, shippingLabel: rate.label, arrival: arrivalText(rate.days) };
  } catch (error) {
    return { error: (error as Error).message };
  }
}

export async function createStripePayment(env: CheckoutEnv, checked: CheckedOrder, notes: (string | undefined)[]) {
  const { orderNumber, delivery, order } = checked;
  const params = new URLSearchParams({
    amount: String(order.total),
    currency: 'usd',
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
    const note = clean(notes[index], 300);
    params.set(`metadata[item_${index + 1}]`, `${line.quantity}× ${line.name}${choices ? ` (${choices})` : ''}${note ? ` · Design: ${note}` : ''}`.slice(0, 500));
  });
  const response = await fetch('https://api.stripe.com/v1/payment_intents', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY!.trim()}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params,
  });
  const payload = await response.json().catch(() => ({})) as { id?: string; client_secret?: string; error?: { message?: string } };
  if (!response.ok || !payload.client_secret || !payload.id) {
    return { error: payload.error?.message || 'Stripe didn’t accept the payment request. Please try again.' };
  }
  return { id: payload.id, clientSecret: payload.client_secret };
}

// Asks Stripe whether a payment went through.
export async function stripePaymentStatus(env: CheckoutEnv, paymentId: string) {
  const response = await fetch(`https://api.stripe.com/v1/payment_intents/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY!.trim()}` },
  });
  const payload = await response.json().catch(() => ({})) as { status?: string };
  return response.ok ? payload.status : undefined;
}

// Refunds part or all of a payment. Stripe sends the money back to the customer's card.
export async function createStripeRefund(env: CheckoutEnv, paymentId: string, amount: number, orderNumber: string) {
  const params = new URLSearchParams({ payment_intent: paymentId, amount: String(amount), 'metadata[order_number]': orderNumber });
  const response = await fetch('https://api.stripe.com/v1/refunds', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY!.trim()}`, 'Content-Type': 'application/x-www-form-urlencoded', 'Idempotency-Key': `${orderNumber}-${amount}-${Date.now()}` },
    body: params,
  });
  const payload = await response.json().catch(() => ({})) as { id?: string; status?: string; error?: { message?: string } };
  if (!response.ok || !payload.id || payload.status === 'failed' || payload.status === 'canceled') {
    return { error: payload.error?.message || 'Stripe didn’t accept the refund. Nothing was refunded.' };
  }
  return { id: payload.id };
}
