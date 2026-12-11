# SJT shop checkout

The bag and checkout work like a large sportswear store's:

1. **Product page:** choose options, design the item, press **Add to Bag**. A small
   "Added to Bag" panel appears with **View Bag** and **Checkout**.
2. **Bag** (`/shop/bag`): picture of each design, options, quantity, **Edit design**, **Remove**.
   The summary shows subtotal, estimated shipping and total, plus how much more is needed for
   free US shipping.
3. **Checkout** (`/shop/checkout`): guest checkout in three steps, each folding into a short
   summary with **Edit** once done.
   - **Delivery:** email, name, country, address, phone (optional)
   - **Shipping:** Standard or Express (US), International standard elsewhere, with arrival dates
   - **Payment:** Stripe's card form, with Apple Pay and Google Pay where the device supports
     them. Card details go straight to Stripe.
4. **Confirmation** (`/shop/order?number=SJT-…`): order number, delivery, items and totals.

Everything is visible only with the shop preview on (`VITE_SJT_COMMERCE_PREVIEW=true`). The
live site shows the locked shop page.

## Trying it now, without Stripe

With no Stripe keys, the payment step says "Payments aren't connected yet" and offers
**Place practice order**. That shows the confirmation page without charging anything.

## Connecting Stripe in test mode

Test mode never moves real money.

1. Create a Stripe account at stripe.com. You do this yourself; no business details are needed
   to use test mode.
2. In the Stripe Dashboard, make sure **Test mode** is on. Under **Developers → API keys**,
   copy:
   - the **publishable key** (starts with `pk_test_`)
   - the **secret key** (starts with `sk_test_`)
3. Add both to `projects/02-smoothie-blog-app/.env.local`. That file is never committed.

   ```
   VITE_STRIPE_PUBLISHABLE_KEY=pk_test_...
   STRIPE_SECRET_KEY=sk_test_...
   ```

4. Restart `npm run dev`, add something to the bag, and check out.
5. Pay with Stripe's test card **4242 4242 4242 4242**, any future expiry date and any
   3-digit security code. Other test cards (declined, 3-D Secure, etc.):
   https://docs.stripe.com/testing
6. The payment appears in the Stripe Dashboard under **Payments**, with the order number,
   shipping address and items in its details.

### Safety

- **Live keys are refused.** If `STRIPE_SECRET_KEY` is a live key (`sk_live_…`), the server
  piece won't take payments unless `SJT_ALLOW_LIVE_PAYMENTS=true` is also set. Only set that
  at launch.
- **Prices come from the server.** The server piece (`server/checkout.ts`) works out the total
  from `content/shop-pricing.ts`. A price changed in the browser is ignored.
- **The secret key** is read only by the server piece. It has no `VITE_` prefix, so it never
  reaches the browser.

## On Cloudflare Pages (later)

The same server piece runs as `functions/api/checkout/payment-intent.ts`. Add
`STRIPE_SECRET_KEY` as a **secret** and `VITE_STRIPE_PUBLISHABLE_KEY` as a variable in the
Pages project settings. **Leave both unset on the live site until the shop launches.**

## Where things are

| What | File |
|---|---|
| Test prices, shipping rates, countries | `content/shop-pricing.ts` |
| Products and options | `content/shop-catalog.ts` |
| Bag (kept on the device) | `src/shop/bag.ts` |
| Bag, checkout and confirmation pages | `src/shop/CheckoutPages.tsx`, `src/shop/checkout.css` |
| Payment server piece | `server/checkout.ts` |
| Cloudflare route for it | `functions/api/checkout/payment-intent.ts` |

## Not built yet (needed before real orders)

- **Real prices:** replace the test prices after samples and supplier costs.
- **Sending orders to the print supplier** (for example Printify), with each design's print file.
- **Customer photos in designs:** they stay in the browser tab and aren't sent with the order
  yet. The bag warns when a design uses one.
- **Saving orders on the server:** confirmations are kept on the buyer's device only. Real
  orders need a Stripe webhook that records each paid order.
- **Sales tax:** Stripe Tax can add it.
- **Order emails:** Stripe sends receipts in live mode once turned on in its settings.
- **Terms of sale and returns policy pages**, linked from checkout.
- **Privacy page:** add a checkout section before launch. Draft:
  > When you order, we collect your name, email, delivery address and (optionally) phone
  > number to make and deliver it. Payments are handled by Stripe: card details go straight
  > to Stripe and SJT never sees them. Your bag is kept in your browser until you order.
  > Order details are shared with our print partner only to make and ship your order.
- **Customer accounts and sign-in:** optional. Guest checkout comes first.
