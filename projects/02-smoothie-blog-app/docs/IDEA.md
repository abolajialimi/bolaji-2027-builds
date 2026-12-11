# Idea: Smoothie, Juice & Tea — Blog, Nearby Spots, and Cup Store

*Bolaji, Dec 10, 2026*

## The idea in one line
A smoothie, juice & tea destination: content that teaches you to make it at home, a map that shows you where to buy it nearby, and a store where you design your own cup in 3D.

## 1. Content — smoothie, juice & tea
- Blog, one post per week: smoothie & salad prep, juices, teas
- Recipes grouped by goal: blood pressure, fat loss, gut health, muscle building, energy, skin
- Prep systems and shopping lists, not just single recipes
- Grows into an app: recipe library, weekly prep plans, auto shopping lists

## 2. Nearby spots — where to buy
Find smoothie, juice, or tea spots near you, shown in **map format**:
- Map pins + list of nearby spots, filterable by type (smoothie / juice / tea), open now, distance
- Click a spot → detail card: name, hours, rating
- If a menu exists, show the products they sell
- Link out to the store's own website
- Later: pre-ordering through the Health Companion app (project 04)

## 3. Cup store with 3D customization (long-term)
- Connect Stripe so clients can buy Yeti-style cups and mugs on the site
- **Style your cup in 3D before buying** — color, lid, design — similar to Nike's shoe customizer
- Feature for later, after the blog/app audience exists
- Build pieces: product catalog + Stripe checkout, 3D customizer (Three.js / React Three Fiber), print-on-demand or supplier fulfillment

## Why it works
- One audience, three ways to serve them: make it (content), buy it (nearby spots), carry it (cup store)
- The blog compounds traffic; the map makes it a daily-use tool; the store turns readers into customers
- I live this routine every morning — I'm the first user

## Rollout
1. Blog first (Q1 2027), one post/week
2. Nearby spots section once the blog has traffic
3. App (Q3 2027) with recipes + prep plans
4. Cup store + 3D customizer last, when there's an audience to sell to

## Cup vendor plan (limited budget)

Start with **print-on-demand** — zero inventory; the vendor prints and ships per order, I keep the margin.

1. **Printful / Printify** (start here) — tumblers and mugs, no upfront cost, integrates with the site + Stripe. Base ~$15–20/tumbler, sell $35–45.
2. **US wholesale blanks** (JDS Industries, Johnson Plastics) — blank stainless tumblers ~$6–10 in small batches; needs a local engraver/printer or sublimation setup. Better margins, some upfront cost.
3. **Alibaba bulk** (only once sales are proven) — blanks $3–6/unit at 100–500 MOQ, plus shipping and inventory risk.

Launch steps:
- Order 2–3 samples first to check quality and photograph for the site (~$60 — the only real upfront cost)
- Price for margin + customization premium ("designed by me")
- At 50+ sales/month, move to wholesale blanks and pocket the difference

### Reality check (checked Dec 10, 2026 against vendor pages)

- **Real landed cost is higher than the base price.** Printify's own 20oz tumbler listings start at **$17.32 and $23.30** base (free plan), plus shipping from **$6.89** — so roughly **$24–30 landed** before Stripe fees (~2.9% + $0.30). At a $35 retail price that leaves only ~$3.50–9.50; at **$45** it leaves ~$13–19. Price the tumbler at $42–45, or charge shipping separately. Samples will run closer to $75–90 for three, not $60.
- **The 3D customizer must be constrained to what the vendor can print.** Print-on-demand tumblers offer a fixed blank (Printify's 20oz: 3 colors, wraparound print area, hand-wash only) — the customer customizes the *wrap design, name/text, and blank color*, not the lid or shape. Nike-style freedom (any color, any lid) needs wholesale blanks + a decorator later. MVP customizer = pick blank color → design the wrap in 3D → export a print file that matches the vendor's template (seam + safe area) → Stripe checkout → order sent to the vendor via their API.
- **No plug-and-play Stripe integration.** Printful/Printify integrate directly with Shopify/Etsy/WooCommerce/Wix; on a custom site, checkout is Stripe and the order is created through the vendor's API — a small backend piece to budget for.
- Sources: printify.com 20oz tumbler listings; printful.com/blog/how-to-make-custom-tumblers (POD total ~$15–25/unit depending on style, typical retail $30–45).

## How printing works + hooking it to blog/app

**Printing:** the vendor uses sublimation/UV printing — the design is heat-printed into the tumbler's coating (not a sticker). The design must match the vendor's flat wrap template, so the 3D customizer exports a flat print file behind the scenes.

**Order flow:**
1. Client designs the cup in the 3D customizer (color, wrap design, name/text)
2. Pays via Stripe checkout on the site
3. Site sends order + print file to Printful/Printify via API
4. Vendor prints, packs with my branding, ships directly to the client
5. Tracking returns via API/webhook; client gets a shipping email

I never touch the cup — my job is the storefront and design experience.

**Hookup:**
- Blog: store pages on the site (product, 3D customizer, checkout); content brings traffic, store is one click away
- Glue: one small backend (serverless function on Vercel) holding the vendor API key, receiving Stripe payment confirmation, creating the vendor order, and handling shipping webhooks
- App: same backend and flow, native customizer + checkout — build the backend once, blog and app both use it

**Pieces to build:** customizer UI → print-file export → Stripe checkout → vendor order API call.

## Accessories to sell alongside the cup

Ranked by fit for the smoothie / juice / tea audience:

**Natural companions to the cup**
1. Reusable straws (metal/silicone) + cleaning brush — cheap, everyone loses them
2. Tea infusers & matcha whisk sets — the tea content sells these directly
3. Insulated lunch/prep bags — for the meal-prep crowd
4. Mason jars with lids & straws — classic smoothie look, giftable

**Print-on-demand friendly (customizable like the cups)**
5. Tote bags — "smoothie run" bag with my designs
6. Aprons — kitchen/prep angle, fun gift item
7. Recipe card decks / printed recipe book — blog content in physical form

**Higher ticket**
8. Portable blender — affiliate link first, own branded version later
9. Water bottles — same 3D customizer, second product line

**Sourcing note (checked Dec 10, 2026):** not all of these come from the same vendor.
- Tote bags, aprons, lunch bags, and water bottles/tumblers are standard print-on-demand catalog items (Printful/Printify), so they can ride the same API order flow as the cup.
- Straws, tea infusers, matcha sets, mason jars, and portable blenders are not print products — they need a separate route: affiliate links first (zero inventory, test demand), then small wholesale batches only for proven sellers. Note some POD tumblers already include a lid + metal straw in the package, so check before selling straws separately.
- Launch pairing: straws + infusers as add-to-cart items beside the cup (via affiliate/sourced route), tote/apron as the POD add-ons. Portable blender stays the long-term hero product.

## Confirmed accessories (Bolaji, Dec 10, 2026)
Water bottles, portable blender, recipe card decks, aprons, tote bags — plus **coasters** (the item you place your cup on for the table; print-on-demand friendly, customizable with the same designs as the cups, great bundle add-on).

## More profitable ideas
- **Digital products** — 30-day smoothie challenge plan / recipe ebook: near-zero cost to deliver, highest margin in the store
- **Gift bundles** — cup + coasters + recipe deck as a set; bundles raise order value and sell at holidays
- **Subscription** — monthly smoothie/tea kit or premium recipe plan; recurring revenue
- **Branded ingredient kits** — chia, flax, protein, matcha under my label (wholesale, later)
- **Corporate/wellness packages** — bulk custom cups for companies and gyms
- **Sponsored content / brand deals** — once blog traffic is real
- **Paid community or course** — prep systems taught live; last, needs the audience first

## Operating model: zero inventory
No stock kept in my apartment — no space, no store (Bolaji, Dec 10, 2026). Everything runs on:
- Print-on-demand (vendor prints + ships per order)
- Digital products (delivered instantly, nothing to store)
- Affiliate links for non-print items until demand is proven
Wholesale/bulk only ever happens if a fulfillment partner holds the stock — never my apartment.

## Artwork is the value proposition (Bolaji, Dec 10, 2026)
The designs are the product: abstract art, pictures, and images printed across mugs, Yeti-style cups, coasters, aprons, ceramics, plastic cups — and everything else print-on-demand can carry:
- Apparel: t-shirts, hoodies, hats, socks
- Home: posters/canvas prints, throw pillows, blankets, shower curtains, wall clocks, cutting boards, plates, towels
- Everyday carry: phone cases, laptop sleeves, backpacks, notebooks/journals, mouse pads
- Small & giftable: stickers, greeting cards, puzzles

Design angles:
- Abstract art (signature collections)
- African/Ankara-inspired patterns — heritage angle few competitors own
- Fruit/smoothie art tying back to the blog
- Faith designs (Psalms, verses) — my audience overlaps
- Motivational quotes, zodiac, professions
- Customer's own photo upload + name personalization (highest willingness to pay)

One design, many products: a single artwork can sell on a cup, coaster, apron, poster, and tote — design once, earn across the catalog. All zero-inventory via print-on-demand.

## Confirmed design collections (Bolaji, Dec 10, 2026)
- **Apparel** with smoothie, juice & tea designs (t-shirts, hoodies, aprons)
- **Home:** cutting boards, canvas prints for home decoration
- **African Ankara-designed patterns** — heritage collection
- **Abstract art** — signature collection
- **Fruit smoothie art** — ties store to blog
- **Faith designs** — Psalms and verses
- **Customer's own photos** — upload + personalize
- **Infused tea** — a **product**, not a print design (Bolaji, Dec 10, 2026): infused tea blends sold in the Shop's Pantry line alongside a smoothie set and chia, through a partner who holds the stock (zero-inventory rule still applies). Still a content line (recipes)

## Hard-copy recipe book — I am the author (Bolaji, Dec 10, 2026)
A physical recipe book for smoothie, juice & organic tea, carrying the same artwork/design family as the store collections. I am the author.
- **Zero-inventory route:** Amazon KDP print-on-demand (paperback + hardcover) — Amazon prints and ships per order, I keep royalties (~60% of list price minus print cost on paperback). No stock in my apartment.
- Cover and interior design match the collections (Ankara/fruit, faith, abstract, infused tea) so book, cups, and coasters read as one brand.
- Content pipeline: blog posts become book chapters — write once, publish twice.
- Bundle potential: book + custom cup + coasters as a gift set.

## Content philosophy: story, not just recipes (Bolaji, Dec 10, 2026)
Every recipe tells a story — how it helps the health and the mind:
- Organic ingredients, focus on quality, not quantity
- Calorie guidance per recipe
- Frequency of usage (daily, few times a week, occasional)
- Connection to blood pressure, heartbeat, digestion, and overall wellbeing/healing
- The why behind each ingredient, in plain language

Framing guardrail: wellness support language ("supports healthy blood pressure"), not medical cure claims — keeps the blog compliant and trustworthy.

## Phased visibility
Early development: customers see recipes only. The e-commerce side (store, customizer, checkout) stays locked/hidden until the audience and product are ready — then it unlocks. Recipes first, revenue layers after.
