# 02 · SJT: Smoothies, Juices & Tea

**Target:** Blog throughout 2027; companion app in Q3

The web MVP is runnable from the repository root with `npm run dev:smoothie`.

SJT is separated into `/recipes`, `/nearby`, and `/shop`. The blog paginates at 12 recipes per page.

Recipes live as Markdown files in `content/recipes/`, one per post. Publishing a recipe means adding a file, with no code change; see [`content/README.md`](content/README.md). The build checks every file and stops with the file name if something is missing or misspelled. Posts marked `draft: true` show only in the dev server.

Each published recipe has its own address, `/recipes/<name>`, where `<name>` is the part of the file name after the number (for example `/recipes/beet-power`). The build writes a real HTML page for each one at `dist/recipes/<name>/index.html`, with the recipe's own title, description, photo preview tags and schema.org recipe data, so links shared in messages show the recipe and search engines can list it. It also writes `dist/recipes/`, `dist/nearby/` and `dist/shop/` pages, so any static host serves every address without rewrite rules. Once the domain is chosen, set `SJT_SITE_URL` (see `.env.example`) so the build adds canonical links, `sitemap.xml` and `robots.txt`. The public shop route stays locked until launch; to preview storefront development locally, set `VITE_SJT_COMMERCE_PREVIEW=true` in `.env.local` and restart Vite. Keep this flag off in production; it is a presentation switch, not access control.

The footer links to an `/advertise` page for brands (sponsored recipes, product features, nearby listings). Its enquiry form doesn't send anything itself: it opens an email to you, pre-filled with the brand's details, in the brand's own email app. Set `VITE_SJT_ADVERT_EMAIL` to receive enquiries; until then the page says enquiries open soon. Set `VITE_SJT_TIKTOK_URL`, `VITE_SJT_YOUTUBE_URL`, `VITE_SJT_PINTEREST_URL`, `VITE_SJT_FACEBOOK_URL` and `VITE_SJT_INSTAGRAM_URL` to show follow icons in the footer; each stays hidden until set.

### Email signup

An optional "One good recipe a week" box appears at the end of the blog page and of each recipe page. Reading never requires it: there is no popup and no sign-in. The form posts straight to your email service in a hidden frame, so the reader stays on the page, and the service sends its own confirmation email. SJT stores nothing.

The box stays hidden until both settings are in `.env.local` (and in your host's settings when you deploy):

- **Kit:** in Kit, create a form, open its embed code and copy the number from `app.kit.com/forms/<number>`. Set `VITE_SJT_NEWSLETTER_PROVIDER=kit` and `VITE_SJT_NEWSLETTER_FORM_URL=https://app.kit.com/forms/<number>/subscriptions`.
- **Buttondown:** set `VITE_SJT_NEWSLETTER_PROVIDER=buttondown` and `VITE_SJT_NEWSLETTER_FORM_URL=https://buttondown.com/api/emails/embed-subscribe/<your-username>`.
- **Mailchimp:** in Audience, then Signup forms, then Embedded forms, copy the address in the form's `action="..."`. Set `VITE_SJT_NEWSLETTER_PROVIDER=mailchimp` and paste that address as `VITE_SJT_NEWSLETTER_FORM_URL`.

Restart the dev server, sign up with your own email once, and confirm the subscriber appears in the service.

### Privacy page

`/privacy` explains, in plain language, what the site does with information: email signups (held by the email service), saved recipes (browser only), location on the Nearby page (sent to Mapbox only after permission), and outside links. It's linked from the footer and the signup box. It names the configured email service automatically. Set `VITE_SJT_CONTACT_EMAIL` for privacy questions (it falls back to the advertising email). Update the page if you add analytics, ads, cookies or accounts. It is a starting point, not legal advice.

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