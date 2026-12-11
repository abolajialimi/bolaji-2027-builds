// Cloudflare Pages runs this at /api/checkout/payment-intent once the site is hosted there.
// Set STRIPE_SECRET_KEY in the Pages project's settings (Settings → Variables and Secrets),
// as a secret. Leave it unset on the live site until the shop launches.

import { createPayment, type CheckoutEnv, type PaymentRequest } from '../../../server/checkout';

type Context = { request: Request; env: CheckoutEnv };

export async function onRequestPost({ request, env }: Context) {
  let body: PaymentRequest;
  try {
    body = await request.json() as PaymentRequest;
  } catch {
    return Response.json({ error: 'Something went wrong. Please try again.' }, { status: 400 });
  }
  const result = await createPayment(body, env);
  return Response.json(result.body, { status: result.status, headers: { 'Cache-Control': 'no-store' } });
}
