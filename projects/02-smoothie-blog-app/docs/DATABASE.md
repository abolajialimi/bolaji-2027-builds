# Database: Cloudflare D1

## What goes where

| What | Where | Why |
|---|---|---|
| Recipes (the blog) | Markdown files in `content/recipes/`, in GitHub | Built into fast pages that search engines can read; GitHub keeps every version. Admin's recipe editor saves the files. |
| Accounts, sign-ins, orders, messages, replies, stock and prices, emails sent, activity, page views | **Cloudflare D1** (live) · `.data/sjt-dev.json` (your Mac) | Changes all the time; read and written by the server. |
| Customers' design files | **Cloudflare R2** (live) · `.data/uploads/` (your Mac) | Images, not records. |

The server reaches all of it through one small interface, `Store` in `server/types.ts`:
`server/store-d1.ts` on the live site, `server/store-file.ts` on your Mac. Nothing else in the
server knows which one it's using, so a future phone or desktop app uses the same server and
the same data (see "Apps" below).

D1 keeps everything in one table, `records` (`migrations/0001_records.sql`): a collection name,
an id, the record as JSON, and a version number. The version lets `Store.update` save a change
only if nobody else saved that record in between, and retry if they did. That keeps stock
counts, payment confirmation, receipts, page views and the hourly cleanup correct when several
requests arrive at once.

## Setting it up: the blog at sjt.apinkestudio.com

You do these, because they need your Cloudflare and GitHub accounts. Everything is in the
Cloudflare dashboard; no command line needed. The shop stays closed throughout.

1. **apinkestudio.com is Active in Cloudflare** (its nameservers point to Cloudflare). Keep the
   Google mail records (MX, SPF, `google._domainkey`) as they are.
2. **Create the database.** Storage & databases → D1 → Create → name `sjt`. Copy its
   **Database ID** into `wrangler.toml` (`database_id`; it isn't secret), or send it to Claude
   to do. Then create the table: open the database → **Console**, paste everything in
   `migrations/0001_records.sql`, and run it.
3. **Create the Pages project.** Workers & Pages → Create → Pages → **Connect to Git** → allow
   Cloudflare to read the `bolaji-2027-builds` repository → choose it.
   - Production branch: `main`
   - Framework preset: None
   - Root directory: `projects/02-smoothie-blog-app`
   - Build command: `npm run build` · Build output directory: `dist`
4. **Settings, before the first build** (the same screen, Environment variables, or later in
   the project → Settings → Variables and secrets). Add for Production and Preview:

   | Name | Value | Type |
   |---|---|---|
   | `SJT_SITE_URL` | `https://sjt.apinkestudio.com` | Text |
   | `VITE_MAPBOX_ACCESS_TOKEN` | the token from your `.env.local` (restrict it to `sjt.apinkestudio.com` in Mapbox first) | Text |
   | `SJT_ADMIN_EMAILS` | your email | Secret |
   | `NODE_VERSION` | `22` | Text |

   Leave `SJT_SHOP_OPEN` and `VITE_SJT_COMMERCE_PREVIEW` unset: the shop stays closed.
5. **Save and deploy.** The first build takes a few minutes. Cloudflare gives it a private
   `…pages.dev` address: that's the preview to check (launch board: blog check).
6. **Put it on the address.** Project → **Custom domains → Set up a custom domain** →
   `sjt.apinkestudio.com`. Cloudflare adds the DNS record itself.
7. **Search engines.** In Google Search Console, add `https://sjt.apinkestudio.com`, verify it
   (Cloudflare can add the record for you), and submit `https://sjt.apinkestudio.com/sitemap.xml`.

Each push to `main` deploys again. Until Resend is set up (Phase 3), the live site can't email
sign-in links, so admin there can't be opened yet; Traffic data is still collected meanwhile.

**Later, for the shop:** R2 file storage (turn it on in `wrangler.toml`), Resend, Stripe, and
the GitHub token for the recipe editor. If SJT moves to its own domain, change `SJT_SITE_URL`,
add the domain, and redirect `sjt.apinkestudio.com` to it with a Cloudflare redirect rule.

## Trying the live setup on your Mac

`npm run cf:dev -w @bolaji/smoothie-blog` builds the site and runs it the way Cloudflare will
(http://localhost:8788), with a local D1 and R2 in `.wrangler/` (not committed). It reads your
settings from `.env.local`. It behaves like the live site: sign-in links are never shown on the
page and practice orders are refused. For everyday work keep using `npm run dev`.

## Backups

- **Point-in-time restore (built in).** D1 can put the database back to how it was at an earlier
  moment ("Time Travel"): `npx wrangler d1 time-travel restore sjt --timestamp=<time>`. How far
  back depends on your Cloudflare plan; check it in the D1 docs before launch.
- **Your own copy.** `npm run db:backup -w @bolaji/smoothie-blog` saves the whole database as
  `backups/sjt-<date>.sql`. That folder is never committed: it holds customer data. Keep copies
  somewhere private (an encrypted drive), and delete old ones you no longer need, since deleted
  customers' data stays in older backups.
- **Spreadsheets.** For a quick look at the data, admin's Orders export (CSV) is easier.

## Changing the table later

Add a new numbered file to `migrations/` (for example `0002_…sql`), then run
`npm run db:migrate:local` to try it and `npm run db:migrate:remote` to apply it live. Never
edit a migration that has already been applied.

## Known limit: the last item in stock

Each order checks stock when the customer pays and takes it once payment is confirmed. If two
customers pay for the last item at the same moment, both can go through and stock drops below
zero. Admin's Needs attention then shows it as oversold, so you can contact one of them. Stopping it fully means holding stock for a
few minutes during checkout, which belongs with the Stripe webhook work (Phase 3).

## Apps (desktop and phone)

The phone app (planned for 2027) and any desktop app talk to this same server, never to D1
directly, so prices, stock, gift sets, refunds and who-can-see-what stay in one place. Before
app work starts, the server needs app sign-in keys (apps don't use browser cookies), a stable
documented list of its addresses, and push notifications (Phase 5).
