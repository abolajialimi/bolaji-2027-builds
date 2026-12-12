# Shop services: validation of features and permissions

Checked Dec 11, 2026 on the dev server (`npm run dev`) with test accounts and stand-in data.
Repeat these checks before launch and after any change to `server/api.ts`.

## Verdict

The shop is sound for a private preview. Permissions are decided by the server on every
request, customers only ever see their own orders, and prices, availability and order changes
can't be forged from the browser. The checks below found four defects, all now fixed.

It is **not ready to take real orders on the live site yet**. Four items block launch: a hosted
database, an email service, the Stripe webhook, and rate limits. See "Before launch" below.

## How it is built

This is **not** a set of separate microservices. The shop is one small server
(`server/api.ts`) split into separate parts. Each part owns its data and only the router
connects them. At SJT's size this is the right choice: one thing to deploy, and one place to
check permissions. Any part can be moved into its own service later, because each one talks
to storage through the same small `Store` interface (get, put, remove, list).

| Part | Addresses | Owns | Who can use it |
|---|---|---|---|
| Catalog and prices | `GET /api/shop/products` | `productSettings` + `content/shop-catalog.ts`, `content/shop-pricing.ts` | Everyone (read only) |
| Checkout and payments | `POST /api/checkout/payment-intent`, `/confirm`, `/practice` | creates `orders`; Stripe (`server/checkout.ts`) | Everyone (the server sets every price) |
| Sign-in | `POST /api/auth/request`, `/verify`, `/logout`; `GET /api/auth/me` | `loginTokens`, `sessions` | Everyone |
| Customer account | `GET /api/account`, `PUT /api/account/profile` | `customers` (own record only) | Signed-in customer |
| Order status | `POST /api/orders/lookup` | reads `orders` | Anyone with the order number **and** its email |
| Customer support | `POST /api/messages` | `messages` | Everyone (5 per email per hour) |
| Traffic | `POST /api/track` | `traffic` (counts only) | Everyone; `/admin` pages are never counted |
| Admin | `/api/admin/…` | reads everything; changes orders, products, messages | Emails in `SJT_ADMIN_EMAILS` only |
| Email | (internal) `server/email.ts` | Resend | Server only |

Where it runs:
- On your Mac: `npm run dev` runs it with a local file database (`.data/`, never committed).
- Live: Cloudflare Pages will run it from `functions/api/[[path]].ts`, which has no database yet.

## Permissions

Results from the automated check, as HTTP status codes. 200 means allowed, 401 means sign in
first, 403 means not allowed.

| Address | Guest | Customer | Admin |
|---|---|---|---|
| `GET /api/shop/products` | 200 | 200 | 200 |
| `GET /api/auth/me` | 200 | 200 | 200 |
| `GET /api/account` | 401 | 200 (own) | 200 (own) |
| `PUT /api/account/profile` | 401 | 200 (own) | 200 (own) |
| `GET /api/admin/overview`, `orders`, `customers`, `products`, `messages`, `traffic`, `health` | 401 | **403** | 200 |
| `PATCH /api/admin/orders/:n`, `/products/:id`, `/messages/:id` | 401 | **403** | 200 |

Admin rights come only from the server setting `SJT_ADMIN_EMAILS`, checked on every admin
request. Hiding the admin page in the browser is a convenience, not the protection. There is
one admin role; a support role with fewer rights can be added when staff join.

## Features by role, and the checks they passed

### Guests (no account)
- **Browse.** Hidden products disappear from the shop. Coming-soon products show "Coming soon"
  and can't be added to the bag.
- **Checkout.**
  - Prices, shipping and availability are worked out again on the server. A price sent from
    the browser is ignored (tested: a "price 1" line was still charged $28.95). Hidden and
    coming-soon products are refused (400).
  - Each order number can be used once (409 on a repeat).
- **Check order status** needs the order number and the email it was placed with. The email
  can be in any letter case. A wrong email gets the same answer as a missing order, so it
  reveals nothing.
- **Customer support, returns and feedback forms.** At most 5 messages per email per hour.

### Customers (signed in)
- **Sign-in** is by email link only, with no passwords.
  - Each link works once and expires after 15 minutes. At most 3 links are sent per email
    every 10 minutes (the 4th gets 429).
  - Opening the link doesn't sign in by itself: the page needs a button press, so email
    scanners can't use the link up.
  - The session is an HttpOnly cookie (scripts can't read it), lasts 30 days, and is Secure
    on https. The server stores only a hash of it. A forged cookie gets 401.
- **My Account** shows only orders placed with that email. Internal notes and the payment id
  are never sent to the customer (checked).
- **Saved address** fills in checkout. It can be changed on the Profile tab.
- **Sign out** ends the session on the server (afterwards `/api/account` gives 401).

### Admins
- **Orders.**
  - Status changes are limited to the steps that come after payment: paid, being made, shipped,
    delivered, cancelled, refunded. An order can't be moved back to unpaid (400).
  - Tracking links must start with `https://`. Anything else, such as `javascript:`, is dropped.
- **Products.** Status and price. Making a product available needs a price between $1 and
  $1,000. Checkout follows the change straight away.
- **Inbox, feedback, customers, traffic, health:** read and update only.

### Every request
- Changes from other websites are refused (403). They must be sent as JSON (otherwise 415).
- Pages are built with React, which escapes text, and no page inserts raw HTML.
- Traffic counts store no IP address, cookie or device detail.

## Shop switch (server)

`SJT_SHOP_OPEN` keeps the shop closed on the server, not only hidden in the browser.
- **Unset (the default, and the live site until launch):**
  - Customer shop, checkout, order status, support and account addresses answer 404,
    "The SJT shop isn't open yet".
  - Sign-in links go to admin emails only. Everyone gets the same reply, so the reply doesn't
    reveal which emails are admins.
  - Admins can still use everything, including trying the shop.
- **`true`:** open to customers. Your `.env.local` has it set to `true` so the preview works
  on your Mac.
- **At launch:** set it together with `VITE_SJT_COMMERCE_PREVIEW=true`.
- **Where to see it:** admin → System health.

Checked with the switch closed and open:

| Address | Guest, closed | Admin, closed | Guest, open |
|---|---|---|---|
| `GET /api/shop/products` | 404 | 200 | 200 |
| `POST /api/checkout/practice` | 404 | 200 | 200 |
| `POST /api/messages` | 404 | 200 | 200 |
| `GET /api/account` | 404 | 200 | 401 |
| Sign-in link for a customer email | not sent | n/a | sent |

## Defects found and fixed in this check

| # | Problem | Fix |
|---|---|---|
| 1 | The JSON-only rule could be passed with `Content-Type: text/plain; x=application/json`. Browsers can send that from another site without asking first. | The type must now be exactly `application/json`. Tested: 415. |
| 2 | An admin request with the id `__proto__` reached built-in object properties in the local file database. | The database reads only its own records. Admin ids must be letters, numbers, `-` or `_`. Tested: 404. |
| 3 | Practice orders (saved as paid with no payment) would be accepted on the live site once a database is connected, as long as Stripe isn't set up. | They are now saved only on the dev server (`SJT_PRACTICE_ORDERS`, never set on Cloudflare). Elsewhere the checkout keeps the practice order on the device only. |
| 4 | Anyone could type someone else's email at checkout and make their delivery address that person's saved address. | An order saves the address only when the buyer is signed in as that email. Tested both cases. |

## Accepted on purpose

- **Guest orders show in the account for that email.** Anyone who places an order with your
  email makes it appear in your account. This is how guest checkout usually works. It shows
  nothing about other people, only orders sent under your own address.
- **"Refunded" in admin doesn't refund the money.** Refund in the Stripe dashboard, which is
  linked from the order, and then set the status. The status can be corrected in either
  direction after payment.

## Before launch

Blockers:
1. **Database:** Cloudflare D1 is written and tested locally (`docs/DATABASE.md`); create it in
   Cloudflare and bind it as `SJT_DB`. Without it, the live site can take a Stripe payment but
   has nowhere to save the order.
2. **Stripe webhook** (`payment_intent.succeeded`). It marks an order paid even if the
   customer closes the page before the confirmation loads.
3. **Email service** (Resend) for sign-in links, order confirmations, replies, refunds,
   shipping emails and admin alerts. Set `SJT_ADMIN_EMAILS` to your email.
4. **File storage** (a Cloudflare R2 bucket bound as `SJT_UPLOADS`) for design print files.
5. **Rate limits at Cloudflare** for `/api/auth/request`, `/api/orders/lookup`,
   `/api/messages`, `/api/uploads` and `/api/track`, and Cloudflare Turnstile on the sign-in and support forms.
   The current limits count per email, so they don't stop one person trying many emails.

Recommended:
6. **A support role** with fewer rights when staff join. (Who changed what is now recorded in
   admin's Activity.)
7. **Security headers** (Content-Security-Policy, Referrer-Policy) in a Cloudflare `_headers`
   file.

## Repeating the check

Run the permission check against `npm run dev` with test emails only, for example
`admin@sjt.test` and `buyer@example.com`. Then delete `.data/sjt-dev.json` and `.data/uploads/`
to clear the test data.

Admin tools added in December 2026 were checked the same way: a customer's account shows
replies and refund amounts but no admin notes, admin emails or payment ids; print files
download for admins only (403 for customers); a design file can't be attached to a second
order; refunds above the amount left are refused; an admin's data can't be deleted; and
deleting a customer keeps their orders without phone number or design files.
