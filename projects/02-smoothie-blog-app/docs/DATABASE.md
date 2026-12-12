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

## Setting it up (Phase 1, in your Cloudflare account)

You do these, because they need your account. Each takes a few minutes.

1. **Cloudflare account and Pages project.** In the Cloudflare dashboard: Workers & Pages →
   Create → Pages → Connect to Git → choose the repository.
   - Root directory: `projects/02-smoothie-blog-app`
   - Build command: `npm run build` · Output directory: `dist`
   - Don't add a custom domain yet.
2. **Sign wrangler in** (on your Mac, once): `npx wrangler login`. It opens Cloudflare in your
   browser to approve.
3. **Create the database:** `npx wrangler d1 create sjt`. Copy the `database_id` it prints into
   `wrangler.toml` (it isn't secret), then create the table:
   `npm run db:migrate:remote -w @bolaji/smoothie-blog`.
4. **Create the file bucket:** `npx wrangler r2 bucket create sjt-uploads`.
5. **Bindings and settings.** Pages reads `wrangler.toml`, which binds `SJT_DB` and
   `SJT_UPLOADS`. In the Pages project → Settings → Variables and secrets, add at least
   `SJT_ADMIN_EMAILS` (your email). Leave `SJT_SHOP_OPEN` unset until launch.

The rest (Resend, Stripe, GitHub token for the recipe editor) comes in Phase 3. Until then
the live site can't email sign-in links, so nobody can sign in there yet; that's expected.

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
