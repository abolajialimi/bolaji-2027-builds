# Plan — Smoothie, Juice & Tea Brand

*Bolaji, Dec 10, 2026. Zero inventory throughout: print-on-demand, digital delivery, affiliate links. ~5 hrs/week alongside work and training.*

## Phase 1 — Blog foundation (Q1 2027, Jan–Mar)
Goal: traffic engine running. Recipes only visible; e-commerce locked until Phase 3.
Content rule: every recipe tells its health story — organic ingredients, quality over quantity, calories, frequency, blood pressure / heartbeat / digestion connection.
- [ ] Pick platform + domain, clean theme with collection artwork
- [x] Recipes are Markdown files in `content/recipes/` (one file per post, drafts supported, checked at build), so a weekly post needs no code change
- [x] Every recipe has its own page at `/recipes/<name>` with search and link-preview tags built in; set `SJT_SITE_URL` once the domain is picked to add the sitemap
- [ ] Publish first 4 posts from existing morning-smoothie recipes (use CONTENT-TEMPLATE.md — story-first format, Post #1 Beet Power already drafted, first 12 mapped)
- [ ] Weekly cadence: 1 post/week (smoothie / juice / infused tea rotation)
- [x] Email list signup built: an optional box on the blog and each recipe page (no popup, no sign-in needed to read). Live once `VITE_SJT_NEWSLETTER_*` points at the chosen email service
- [ ] Choose the email service (Kit recommended) and set the signup form address
- [ ] **Pending:** social profiles. Footer icons for TikTok, YouTube, Pinterest, Facebook and Instagram are built; add each profile address (`VITE_SJT_*_URL`) when the accounts are ready
- [ ] Affiliate links in posts (blenders, ingredients, containers)
- **Milestone:** 12 posts live, email list growing

## Phase 2 — Digital product + nearby spots (Q2 2027, Apr–Jun)
Goal: first revenue.
- [x] Build a 20-recipe structured library and a downloadable 3-recipe PDF sampler for the 30-day guide
- [ ] Package and quality-check all 20+ story-first recipes into the paid 30-day challenge / ebook ($9–29)
- [ ] Configure Stripe checkout and secure automatic download delivery; the app currently exposes a gated checkout slot only
- [x] Implement the nearby spots map/list with smoothie/juice/tea filters, radius, provider-reported open status, place details, and directions fallback links
- [ ] **To do:** restrict the current Mapbox token to your own web addresses. In your Mapbox account, open Tokens, choose the token in `.env.local`, and add allowed URLs: `http://localhost:5173`, `http://localhost:5177` and the live SJT domain once you have it. Right now it works from any website
- [ ] Create separate Mapbox public tokens for development and production; allow only `localhost:<dev-port>` and the deployed SJT domain, with public map/search read access only
- [x] Copy `.env.example` to `.env.local`, set `VITE_MAPBOX_ACCESS_TOKEN`, restart Vite, and verify from the allowed `localhost` origin (not `127.0.0.1`). Verified Dec 10, 2026: map and place search work locally (tested with a Manhattan location). The token is not URL-restricted yet
- [ ] Confirm the first launch country is covered by Mapbox Search Box POI data; if not, select a hosted provider with local coverage or curate SJT-owned venue listings
- [ ] Do not use the public Overpass endpoint as a production fallback; Leaflet is a renderer, not a place-search service. Consider a hosted OSM provider or self-hosting only if operations are budgeted
- [ ] Test the fallback for missing/invalid token, denied location, provider timeout, empty results, and Mapbox basemap failure; ensure Google Maps and Apple Maps handoff links still work
- [ ] Verify Search Box results are transient only, attribution is visible, pricing/free-tier usage is monitored, and Mapbox terms permit the exact use case
- **Milestone:** first digital sale; map live

**Q2 status:** 20-recipe library, downloadable sampler, Mapbox discovery UI, and Google/Apple fallback are implemented. Q2 is not complete: the paid guide needs editorial/nutrition review and secure Stripe delivery; the map needs a restricted public token and launch-area validation. Do not mark the first-sale/map-live milestone complete until validated.

## Website Information Architecture

- `/recipes`: recipe journal, filtered by drink type and wellness goal, 12 cards per page.
- `/nearby`: standalone local discovery page.
- `/shop`: short locked page in public builds; the Q3/Q4 storefront prototype is enabled only with `VITE_SJT_COMMERCE_PREVIEW=true` in local development.

## Phase 3 — App + store launch (Q3 2027, Jul–Sep)
Goal: products people can hold.
- [ ] App: recipe library by goal, weekly prep plans, shopping lists
- [x] Preview product pages for the tumbler and mug at `/shop/cup` and `/shop/mug` (planned price, design choices, specs, care, a "before it goes on sale" list). Edit them in `content/shop-catalog.ts`; preview only, nothing can be bought
- [x] Pantry line in the Shop preview: infused tea blends, the smoothie set and chia seeds at `/shop/infused-tea`, `/shop/smoothie-set`, `/shop/chia`. Still to decide: the food partner (holds stock and ships), food labelling and safety rules, set contents, prices
- [ ] Cup store: Printful/Printify account, order samples (~$75–90), photograph them
- [x] 3D design preview on product pages (three.js, `src/DesignViewer.tsx`): pick a design and see it on the tumbler, insulated steel cup, mug, coasters, canvas print, recipe book, recipe deck, apron and T-shirt; drag to turn; name on cups, apron and tee; shirt colour. Designs are code-drawn samples until real artwork is added to `DESIGN_IMAGES` in `src/designWraps.ts`
- [x] Shop stages: in development (tumbler, insulated steel cup, mug, coasters, kitchen canvas, T-shirt, recipe book); concept (apron, recipe deck, pantry line)
- [x] Design studio on every designable product (`src/studio/`): 22 code-drawn patterns in 6 collections (Ankara, Abstract, Fruit, Tea & botanicals, Faith, Geometric) shown as a picture gallery with tabs; 9 colour sets plus custom colours; size and rotation; "Build a pattern" repeats a sticker or the customer's own image (grid, brick, scattered); the customer's image as a full background with a blurry-print warning; text in 5 fonts with colour and label; 14 stickers; drag to place in a flat view; saved on the device. Images stay in the browser (not uploaded); a rights tick-box comes first
- [ ] Design studio, next: share link and saved designs list; print-file export for the vendor; text check before printing; replace sample patterns with finished artwork (`PATTERN_IMAGES` in `src/studio/patterns.ts`)
- [ ] 3D customizer, remaining: real artwork files, exact vendor templates (seam and safe area), confirmed blank colours, export of the print file for the vendor
- [x] Bag and test checkout in the shop preview (docs/CHECKOUT.md): Add to Bag with an "Added to Bag" panel, bag page with design pictures, quantity, edit design and remove; guest checkout in steps (delivery, shipping with arrival dates, Stripe payment) with the order summary alongside; order confirmation. Test prices in `content/shop-pricing.ts`; the server piece prices orders itself and refuses live Stripe keys. Practice orders work before Stripe is connected
- [ ] Checkout, next: connect Stripe test keys and try a test card; real prices; send orders to the print supplier with print files; customer images with the order; Stripe webhook to record paid orders; sales tax; terms of sale and returns pages; checkout section on the privacy page; customer accounts (optional)
- [x] Accounts, customer service and admin (docs/ACCOUNTS-AND-ADMIN.md), shop preview only: email-link sign-in; My Account with order tracking, buy again and saved address; Customer Support form (orders, returns, feedback with rating, advertising); Shipping & Delivery and Returns pages (drafts); Check Order Status; Customer service footer column. Admin at `/admin`: overview, orders (status, tracking, customer emails, notes), customers, products (available/coming soon/hidden and price, enforced by the server), inbox, feedback, cookie-free page-view counts, blog list, social and email set-up, system health
- [x] Gift set builder (concept, shop preview only): choose 2–6 shop products, one design for the printed ones, and a written card; priced on the server as the sum of the items; shows in bag, checkout, order status, account and admin. To decide: printed or handwritten card, gift box, set discount, shipping items from different partners together
- [ ] Accounts and admin, next: hosted database (Cloudflare D1 or Supabase) for the live site; Resend for sign-in and shipping emails; editing recipes from admin; live chat; gift cards; nearby spots management
- [ ] Launch collections: Ankara/fruit, faith, abstract, infused tea
- [ ] Accessories: coasters, tote bags, aprons, water bottles (POD); blender/infusers (affiliate)
- **Milestone:** first cup order shipped by vendor

## Phase 4 — Book + bundles (Q4 2027, Oct–Dec)
Goal: author + higher order value.
- [ ] Compile blog recipes into book manuscript (smoothie, juice, organic tea)
- [ ] Cover + interior design matching collection artwork
- [ ] Publish on Amazon KDP: paperback + hardcover (print-on-demand, zero stock)
- [ ] Gift bundles: book + custom cup + coasters ($79–99)
- [ ] Recipe card decks, canvas prints, cutting boards added to store
- **Milestone:** book live on Amazon with my name as author

## Phase 5 — Scale what works (2028)
- [ ] Subscription: premium recipe plan / monthly challenge club ($7–12/mo)
- [ ] Featured listings: local shops pay to appear first on the map
- [ ] Corporate/wellness bulk cup packages
- [ ] Sponsored content once traffic is real
- [ ] Review: double down on the top earner, park the rest

## Numbers to watch
- Pageviews/month (traffic is the hard part — everything else follows)
- Email subscribers
- Conversion: digital ~0.1% of readers, cup ~0.075% gets near $1,000/mo combined with ads
- Revenue by line: ads / affiliate / digital / POD / book royalties

## Rules
1. Zero inventory — vendors and Amazon hold all stock, never my apartment
2. One phase at a time; blog post every week no matter what
3. Design once, sell across products (cup, coaster, apron, canvas, book cover)
4. Samples before selling anything physical
