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
| Overview | **Needs attention** first: orders paid over 2 days ago and not started, messages with no reply after 24 hours, orders whose customer image is missing, and shipped orders without tracking (each opens the order or message). Then orders to make and ship, sales, open messages, customers, page views, recent orders, and warnings for anything not set up. |
| Launch board | A board of every task and blocker on the way to launch, grouped by milestone (Phase 1 to 5): **Not started**, **In progress**, **Blocked** (with what it's waiting on) and **Done**. Drag cards between columns or use each card's menu; open a card to set the owner, priority, launch blocker and notes. Each card says whether it's for the **Blog**, the **Shop**, or **Blog + shop**, because the blog can go live before the shop opens (the shop stays closed until `SJT_SHOP_OPEN=true`). The top shows how many blockers are left **before the blog can go live** and **before the shop can open**; click either, or use the Blog launch / Shop launch switch, to see just those. Launch blockers, blocked cards and the next milestone are highlighted. It starts with the punch list from `content/launch-plan.ts`. Tasks added to that list later appear on the board once; starting tasks nobody has edited are updated; your edits and deletions are kept. Status changes are logged in Activity. |
| Orders | Filter and search. Tick orders to **print packing slips**, **mark several as being made, shipped or delivered** (optionally emailing each customer), or **export a spreadsheet (CSV)**. Open an order to see the items, design, customer and address; **download the print file** of a design made with the customer's own image; move it along with tracking and a customer email; **refund** part or all of it through Stripe (practice orders: recorded only), optionally cancelling it; keep a private note; and see whether the order confirmation was emailed. |
| Customers | Everyone who has ordered or signed in. Open one for their orders, messages, saved address and a private note, and to **delete their data** when they ask (their account, address, messages, email records and sign-ins go; orders stay as tax records without phone number or design files). |
| Products | Make each product **Available**, **Coming soon** or **Hidden**, set its price, and set its **stock** (see Stock below). The shop and checkout follow these straight away, and the server refuses to sell hidden or coming-soon products, or more than is in stock. Descriptions, options and photos are still edited in `content/shop-catalog.ts`. |
| Inbox | Support, returns, product questions and advertising enquiries. **Reply from here**: the reply is emailed to the customer and kept with the message and in their account (Messages tab). Mark done, keep a private note. |
| Feedback | Feedback messages with the average star rating. |
| Emails | Every email the site sent (order confirmations, replies, refunds, status updates, admin alerts; not sign-in links). On your Mac nothing is really sent, so each email is kept in full here to read. |
| Traffic | Visits, unique visitors, page views, pages per visit, average time on site and bounce rate for any dates (compared with the period before); top, landing and exit pages; where visitors came from (search, social, email, campaigns, sites); devices and countries; CSV export. Counted by SJT's own server without cookies (`server/analytics.ts`). |
| SEO | Every page's search phrase checked in the 7 places (title, address, heading, text, link text, photo description, page description), with a Google preview. Plan: `docs/SEO-AND-GROWTH.md`. |
| Blog | Every recipe, published or draft. Open one to **edit it in a form** (title, photo, ingredients, story, method, swaps, cautions), **preview** the real recipe page, then **save as a draft**, **publish**, or **move it back to drafts**. **New recipe** starts a blank one; its web address comes from the title. The same checks as the build run before saving, so a saved recipe always builds. See Recipe editor below. |
| Social & email | Which social profiles, newsletter and contact addresses are set up. |
| Activity | Who changed what: order updates, refunds, replies, products and prices, customer notes and deletions, and automatic cleanups. |
| System health | Database, payments, email service, admins, map and newsletter: what's connected and what isn't. |

## Interns and helpers

Put their emails in `SJT_TEAM_EMAILS` (comma-separated). They can sign in while the shop is
closed and use the **launch board** only: no orders, customers, messages, emails, settings or
recipes. The server checks this on every request. To give someone everything, use
`SJT_ADMIN_EMAILS` instead.

## Trying it on your Mac

1. Your local admin email is set in `.env.local` as `SJT_ADMIN_EMAILS=admin@sjt.test`. Change it to
   your own email if you like, then restart `npm run dev`.
2. Go to http://localhost:5177/admin, enter that email, and press **Open sign-in link**. With no
   email service set up, the link shows on the page instead of being emailed. Then press **Sign in**.
3. Place a practice order in the shop, then manage it in admin.

Local data is kept in `.data/sjt-dev.json`, and design print files in `.data/uploads/`; neither is committed. Delete them to start fresh.

### What's sent and when

| Email | To | When |
|---|---|---|
| Order confirmation | Customer | When the order is paid (once) |
| New order | Every admin | When an order is paid |
| New message | Every admin | When a customer sends a message |
| Reply | Customer | When you reply in the inbox |
| Refund | Customer | When you refund (if ticked) |
| Being made, shipped, delivered, cancelled | Customer | When you change the status (if ticked) |

### Stock

Each product is **Made to order** (no limit: print on demand), has a **Count**, or is counted
**By option**, with a count for each value of one choice the customer picks from a list: each
tea blend, shirt colour or recipe-book format. Designs made in the design studio have no fixed
Design choice, so those products use a single count.

- Stock goes down when an order is paid, and back up once if the order is cancelled or fully
  refunded (each change is in Activity).
- The product page shows "Only 3 left" (5 or fewer) and "Sold out", and counts what's already
  in the bag. Shop cards say SOLD OUT. The bag and checkout refuse more than is left.
- A gift set takes from its items' stock. An item counted by option can't go in a gift set,
  because the set doesn't ask which option.
- Products with 3 or fewer left appear under Needs attention. Two customers paying for the
  last one at the same moment can oversell by one; Needs attention then shows it as below zero.

### Recipe editor

- **On your Mac**, saving writes the file in `content/recipes/` and the blog updates at once.
  Nothing goes online until you commit and push as usual.
- **On the live site**, saving commits the file to GitHub, and Cloudflare Pages rebuilds the
  site (about a minute) if the Pages project is connected to the repository. Set these server
  secrets: `SJT_GITHUB_TOKEN` (a fine-grained GitHub token for this one repository with
  **Contents: read and write** and nothing else), `SJT_GITHUB_REPO` (`owner/name`), and
  optionally `SJT_GITHUB_BRANCH` (default `main`) and `SJT_GITHUB_RECIPES_PATH` (default
  `projects/02-smoothie-blog-app/content/recipes`). Commit messages name the recipe, not you
  (the repository is public).
- If someone else saved the same recipe after you opened it, your save is refused rather than
  overwriting theirs; open it again.
- Photos are a web address (`https://`) or a file you've added to `public/`. Uploading photos
  from the editor isn't built yet.
- Recipes aren't deleted from admin: move one to drafts to take it off the blog.

### Housekeeping

When admin's overview opens (at most once an hour) the server removes checkouts never paid
for after 3 days (after checking with Stripe), design files never ordered after 7 days, and
expired sign-ins. Each cleanup is listed in Activity.

## Before going live

1. **Database (Cloudflare D1).** Built and tested locally; create it in your Cloudflare account
   and bind it as `SJT_DB` (steps in `docs/DATABASE.md`). Until then the live server answers
   "not set up" for accounts, orders and messages.
2. **Email service.** Create a Resend account, verify your domain, and set `RESEND_API_KEY` and
   `SJT_EMAIL_FROM` (for example `SJT <hello@yourdomain>`) as server secrets.
3. **Admin email.** Set `SJT_ADMIN_EMAILS` to your own email on the server.
   Until you set `SJT_SHOP_OPEN=true` there, only admins can sign in, order or send messages
   (see docs/SHOP-VALIDATION.md).
4. **Review the drafts**: shipping and returns policies, and the new privacy page sections.
5. **Stripe webhook** to record payments that finish after the customer leaves the page
   (see `docs/CHECKOUT.md`). Until then, a receipt is sent when the order page confirms payment.
6. **File storage for design print files.** Create a Cloudflare R2 bucket and bind it to the
   Pages project as `SJT_UPLOADS`. Without it, designs made with a customer's own image can't
   be saved, and admin lists those orders under Needs attention.
7. **Reply address (optional).** Set `SJT_EMAIL_REPLY_TO` if customers' replies to emails
   should go somewhere other than the From address.
8. **Recipe editor on the live site.** Connect the Cloudflare Pages project to the GitHub
   repository and set `SJT_GITHUB_TOKEN` and `SJT_GITHUB_REPO` (see Recipe editor above).
9. **Stock.** Set counts in Products for anything you keep on hand; leave print-on-demand
   products as Made to order.

## Where the code is

| What | File |
|---|---|
| Every `/api/…` address (sign-in, orders, messages, traffic, admin) | `server/api.ts` |
| Record types and the `Store` interface | `server/types.ts` |
| Local file database (your Mac) | `server/store-file.ts` |
| Cloudflare D1 database (live) and its table | `server/store-d1.ts`, `migrations/` (see `docs/DATABASE.md`) |
| Emails (Resend) | `server/email.ts` |
| Stock rules (shared by shop, checkout and server) | `content/shop-pricing.ts` |
| Recipe editor: form ⇄ Markdown, checks | `content/recipe-form.ts`, `content/recipe-parse.ts` |
| Recipe editor: saving on the Mac / to GitHub | `server/recipes-folder.ts`, `server/recipes-github.ts` |
| Cloudflare Pages route | `functions/api/[[path]].ts` |
| Account and sign-in pages | `src/account/` |
| Customer service pages | `src/help/HelpPages.tsx` |
| Admin | `src/admin/` |
