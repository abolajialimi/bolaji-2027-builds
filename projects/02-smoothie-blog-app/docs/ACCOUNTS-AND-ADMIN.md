# Accounts, customer service and admin

Everything here shows only with the shop preview on (`VITE_SJT_COMMERCE_PREVIEW=true`).
The live site still shows the locked shop.

## For customers

| Page | Address | What it does |
|---|---|---|
| My Account | `/account` | Sign in with an emailed link (no password). See every order with its progress (Ordered → Being made → Shipped → Delivered), tracking, **Buy again**, and a saved delivery address that checkout fills in. Orders placed as a guest show up when signing in with the same email. |
| Customer Support | `/help/contact` | One form for order questions, returns, product questions, feedback (with a star rating), advertising and anything else. |
| Start a Return or Exchange | `/help/contact?topic=return` | The same form, set to returns, asking for the order number. |
| Shipping & Delivery | `/help/shipping` | Rates and times, taken from `content/shop-pricing.ts`. **Draft.** |
| Returns & Exchanges Policy | `/help/returns` | Made-to-order policy: free replacement or refund for damage or misprints within 30 days. **Draft.** |
| Check Order Status | `/order-status` | Order number + email, no account needed. |

These are linked from a **Customer service** column above the footer and from the account
icon in the header.

Not built: live chat and gift cards (both from the example footer). Live chat needs a chat
service, and gift cards need Stripe set up for them; both can come later.

## For you: admin

Open `/admin` and sign in with an email listed in `SJT_ADMIN_EMAILS`. The server checks this on
every admin request, not just the page.

| Section | What you can do |
|---|---|
| Overview | Orders to make and ship, sales and orders in the last 30 days, open messages, customers, page views, recent orders, and warnings for anything not set up. |
| Orders | Filter and search. Open an order to see the items, design, customer and address, then move it along (paid → being made → shipped → delivered, or cancelled/refunded), add the carrier and tracking number, choose whether to email the customer, and keep a private note. |
| Customers | Everyone who has ordered or signed in: orders, amount spent, last order, last sign-in. |
| Products | Make each product **Available**, **Coming soon** or **Hidden**, and set its price. The shop and checkout follow these straight away, and the server refuses to sell hidden or coming-soon products. |
| Inbox | Support, returns, product questions and advertising enquiries. Reply by email, mark done, keep a private note. |
| Feedback | Feedback messages with the average star rating. |
| Traffic | Page views for the last 30 days, top pages and referring sites, counted without cookies or personal data. |
| Blog | Every recipe, published or draft. Recipes are still edited as files in `content/recipes/`. |
| Social & email | Which social profiles, newsletter and contact addresses are set up. |
| System health | Database, payments, email service, admins, map and newsletter: what's connected and what isn't. |

## Trying it on your Mac

1. Your local admin email is set in `.env.local` as `SJT_ADMIN_EMAILS=admin@sjt.test`. Change it to
   your own email if you like, then restart `npm run dev`.
2. Go to http://localhost:5177/admin, enter that email, and press **Open sign-in link**. With no
   email service set up, the link shows on the page instead of being emailed. Then press **Sign in**.
3. Place a practice order in the shop, then manage it in admin.

Local data is kept in `.data/sjt-dev.json`, which is never committed. Delete it to start fresh.

## Before going live

1. **Hosted database.** On your Mac, records go in a local file. The live site needs a database:
   Cloudflare D1 if the site is on Cloudflare Pages, or Supabase. `server/types.ts` defines the
   small `Store` interface it has to provide (get, put, remove, list). Until one is connected,
   the live server answers "not set up" for accounts, orders and messages.
2. **Email service.** Create a Resend account, verify your domain, and set `RESEND_API_KEY` and
   `SJT_EMAIL_FROM` (for example `SJT <hello@yourdomain>`) as server secrets.
3. **Admin email.** Set `SJT_ADMIN_EMAILS` to your own email on the server.
   Until you set `SJT_SHOP_OPEN=true` there, only admins can sign in, order or send messages
   (see docs/SHOP-VALIDATION.md).
4. **Review the drafts**: shipping and returns policies, and the new privacy page sections.
5. **Stripe webhook** to record payments that finish after the customer leaves the page
   (see `docs/CHECKOUT.md`).

## Where the code is

| What | File |
|---|---|
| Every `/api/…` address (sign-in, orders, messages, traffic, admin) | `server/api.ts` |
| Record types and the `Store` interface | `server/types.ts` |
| Local file database | `server/store-file.ts` |
| Emails (Resend) | `server/email.ts` |
| Cloudflare Pages route | `functions/api/[[path]].ts` |
| Account and sign-in pages | `src/account/` |
| Customer service pages | `src/help/HelpPages.tsx` |
| Admin | `src/admin/` |
