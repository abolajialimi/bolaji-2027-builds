# 02 · SJT: Smoothies, Juices & Tea

**Target:** Blog throughout 2027; companion app in Q3

The web MVP is runnable from the repository root with `npm run dev:smoothie`.

SJT is separated into `/blog`, `/nearby`, and `/shop`. The blog paginates at 12 recipes per page. The public shop route stays locked until launch; to preview storefront development locally, set `VITE_SJT_COMMERCE_PREVIEW=true` in `.env.local` and restart Vite. Keep this flag off in production; it is a presentation switch, not access control.

Q2 work adds a location-permission-based Mapbox nearby map and a downloadable guide sampler. If Mapbox is not configured or unavailable, users can continue in Google Maps or Apple Maps. Place results are displayed transiently and not saved. Mapbox Search Box currently documents POI coverage for the US, Canada, and Europe; verify the launch market before relying on its results elsewhere. The paid guide checkout stays disabled until Stripe checkout and secure delivery are configured.

To configure the map, copy `.env.example` to `.env.local` in this workspace and add a Mapbox public token restricted to your local and production SJT domains. Never put a secret token in a `VITE_*` variable. For the guide, add `VITE_SJT_GUIDE_CHECKOUT_URL` using a `https://buy.stripe.com/...` Payment Link. This URL is public client configuration, not a secret key. Configure Stripe post-payment delivery to a secure fulfillment endpoint before enabling paid sales; the current frontend only gates the checkout link and does not fulfill paid downloads.

## Purpose

Publish approachable smoothie, fresh juice, and tea recipes throughout the year, then make the most useful reading and planning workflows available in an app.

## MVP Path

- Begin with a fast, responsive blog and a consistent format for smoothies, juices, and tea.
- Categorize content by drink type, with mood tags such as Bright, Green, and Slow start as secondary labels.
- Tell the story before the measurements: goal, estimated calories, frequency guidance, ingredient context, and a cautious body connection.
- Include quality notes, practical swaps, and a gentle caution with each recipe; treat nutrition numbers as estimates pending verification.
- Add search, serving sizes, ingredient lists, and preparation steps.
- Publish editorially reviewed dietary and allergen notes; do not infer them from recipe text.
- In Q3, add app browsing, saved recipes, and a simple shopping list.

## Acceptance Checks

- Articles are readable on phones and accessible by keyboard and screen reader.
- Each recipe shows servings, ingredients, steps, and relevant editorial notes.
- Smoothies, juices, and tea each have a working category filter and correctly labeled recipe details.
- Readers can also filter recipes by the documented wellness goals.
- Recipe details put context before quantities and avoid claims that food cures or treats conditions.
- Nearby spots can be searched by location, drink type, radius, and provider-reported open status; missing listing data is shown as unavailable.
- The guide sampler downloads as a PDF; a successful payment and secure full-guide delivery are not yet configured.
- Nearby business data is queried on demand after location permission; verify actual coverage in the intended launch area before calling the map live.
- App users can save and remove a recipe without losing the article content.
- Images have appropriate alternative text and are optimized for page speed.

## Boundaries and Open Questions

Content is general food information, not medical or nutrition treatment advice. Tea recipes identify steeping or simmering steps; juice recipes distinguish juicing from blending and straining. Decide the publishing platform, app framework, and whether user accounts are necessary before implementing sync.