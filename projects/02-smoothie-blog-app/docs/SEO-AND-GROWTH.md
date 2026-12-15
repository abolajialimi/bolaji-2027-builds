# SEO, analytics and hosting plan

*Dec 13, 2026. How SJT gets found in search, how we see what visitors do, and which services run the site.*

**Status key:** ✅ built · 🟡 built, needs a setting or account · ⬜ to do

---

## 1. Choosing keywords (brainstorm → organize → research → compare → refine → map)

A keyword is the phrase a reader types into Google: *peach ginger smoothie*, not *The slow morning*. SJT's recipe names are warm and editorial, which suits readers but means nothing to a search engine. So every recipe keeps its own name and also gets one **main search phrase** that appears in the 7 places listed in section 2.

| Step | What to do | Who | Status |
|---|---|---|---|
| **1. Brainstorm** | List every phrase a reader might type: drink + main ingredients ("mango oat smoothie"), drink + moment ("breakfast smoothie", "iced tea for summer"), how-to ("how to make green juice without a juicer"), equipment ("smoothie cup with straw"). | You + intern | ✅ first list below |
| **2. Organize** | Group phrases into **site** (smoothie recipes, juice recipes, tea recipes), **section** (green smoothies, iced teas, fresh juices) and **recipe** phrases (one per recipe). Shop phrases (gift set, recipe book, tumbler) go in their own group. | Claude | ✅ |
| **3. Research** | For each phrase, check monthly searches and competition in **Google Keyword Planner** (free with a Google Ads account, no ads needed), **Google Trends** (seasons: iced tea peaks in summer, ginger tea in winter), Google's own **autocomplete** and **"People also ask"**, and **Pinterest Trends** (recipes travel on Pinterest). | Intern | ⬜ |
| **4. Compare** | Prefer phrases with steady searches and weaker competition (long phrases like "strawberry basil smoothie" beat "smoothie"). Look at the top 5 Google results for each: if they're all huge recipe sites, choose a more specific phrase. | You + intern | ⬜ |
| **5. Refine** | Drop phrases that make health claims ("detox", "cleanse", "lower blood pressure", "lung clear"). Google holds health pages to a higher standard, and claims need proof. Keep wording plain and true to the recipe. | You | ⬜ |
| **6. Map** | One main phrase per page, never two pages for the same phrase (they'd compete). The map lives in each recipe file as `keyword:` and `slug:` and shows in **Admin → SEO**. | Claude | ✅ drafted |

### Site and section phrases

| Page | Main phrase | Supporting phrases |
|---|---|---|
| Home / recipes `/recipes` (the home page shows it too) | smoothie, juice and tea recipes | healthy smoothie recipes, homemade juice recipes, herbal tea recipes |
| Nearby `/nearby` | smoothie and juice bars near me | tea shops near me, juice bar near me |
| Shop `/shop` (when open) | smoothie and tea gifts | smoothie recipe book, insulated smoothie cup, tea gift set |
| Section pages (⬜ next) | green smoothie recipes · fresh juice recipes · iced tea recipes | breakfast smoothies, protein smoothies, herbal teas |

### Recipe phrases (draft: confirm in step 3)

| Recipe | Main phrase | Address |
|---|---|---|
| The slow morning | peach ginger smoothie | /recipes/peach-ginger-smoothie |
| Garden at noon | spinach pear smoothie | /recipes/spinach-pear-smoothie |
| Berry after rain | blueberry oat smoothie | /recipes/blueberry-oat-smoothie |
| Somewhere warm | pineapple coconut smoothie | /recipes/pineapple-coconut-smoothie |
| A little cocoa | chocolate banana smoothie | /recipes/chocolate-banana-smoothie |
| Ruby hour | strawberry beet smoothie | /recipes/strawberry-beet-smoothie |
| Citrus on the counter | carrot orange ginger juice | /recipes/carrot-orange-ginger-juice |
| The green press | cucumber celery green juice | /recipes/cucumber-celery-green-juice |
| Ruby root juice | beet apple juice | /recipes/beet-apple-juice |
| Mint, steeped slowly | fresh mint tea | /recipes/fresh-mint-tea |
| Ginger after rain | lemon ginger tea | /recipes/lemon-ginger-tea |
| Hibiscus in the afternoon | iced hibiscus tea | /recipes/iced-hibiscus-tea |
| Soft green morning | avocado spinach smoothie | /recipes/avocado-spinach-smoothie |
| Mango, slow and golden | mango oat smoothie | /recipes/mango-oat-smoothie |
| Strawberry garden | strawberry basil smoothie | /recipes/strawberry-basil-smoothie |
| Cherry after hours | cherry chocolate smoothie | /recipes/cherry-chocolate-smoothie |
| Pineapple on ice | pineapple cucumber juice | /recipes/pineapple-cucumber-juice |
| Red summer glass | watermelon mint juice | /recipes/watermelon-mint-juice |
| Rooibos by the window | rooibos orange tea | /recipes/rooibos-orange-tea |
| Apple peel simmer | apple cinnamon tea | /recipes/apple-cinnamon-tea |

Drafts have phrases too (in their files). Several draft names ("Gut Flush", "Lung Clear", "Iron Boost", "Citrus Cleanse") read as health claims; their search phrases avoid that, and the names should be reviewed before they're published.

---

## 2. On-page SEO: the 7 places a keyword goes on every page

Every page uses its main phrase naturally (written for people, never stuffed or hidden) in these 7 places. **Admin → SEO** checks all 7 for every page and shows what's missing.

| # | Place | How SJT does it | Status |
|---|---|---|---|
| 1 | **Page title** (`<title>`, the blue link in Google) | "Peach Ginger Smoothie Recipe: The Slow Morning · SJT", under 60 characters, phrase first | ✅ |
| 2 | **Web address** | `/recipes/peach-ginger-smoothie`. Old addresses (`/recipes/sunrise`, and anything under the former `/blog` section) send visitors and Google to the new one (a permanent 301 redirect) | ✅ |
| 3 | **Headings** | The page's one `<h1>` holds the recipe name *and* the phrase ("The slow morning · Peach ginger smoothie"); `<h2>`s for Ingredients and Method | ✅ |
| 4 | **Text** | Phrase in the first paragraph of the page, plus the deck and the ingredients. The intro line under the heading says it in plain words | ✅ |
| 5 | **Link text** | Every link to a recipe shows the phrase, not "click here" or "view" (cards, "More like this", Nearby). Ask other sites to do the same (section 3) | ✅ |
| 6 | **Image alt text** | Says what the photo actually shows. When the real photos are taken, describe the drink by name ("Peach ginger smoothie in a glass with sliced peaches"). Today's stock photos are described honestly, so they don't all name the drink yet | 🟡 needs real photos |
| 7 | **Page description** (`<meta name="description">`, the grey text under the link in Google) | Starts with the phrase, says time and servings, under 160 characters | ✅ |

**Also built for search engines**

| What | Why | Status |
|---|---|---|
| Every page's title, description, address and preview picture are in the HTML itself (not only after JavaScript runs) | Google, Bing and link previews read them straight away | ✅ |
| Recipe data (schema.org `Recipe`: ingredients, steps, time, photo) | Lets Google show recipe cards with the photo and time | ✅ |
| Breadcrumbs (Blog › Smoothies › recipe) and site name data | Shows "SJT › Blog" instead of a bare address in results | ✅ |
| `sitemap.xml` listing every public page and published recipe | Google finds new recipes quickly | 🟡 written once `SJT_SITE_URL` is set |
| `robots.txt`; admin, account, bag and checkout marked "don't index" | Keeps private and empty pages out of results | ✅ |
| Fast pages (pictures sized for each place, lazy loading, no heavy trackers) | Speed is part of Google's ranking | ✅ check with PageSpeed Insights after launch |
| Works on phones | Google ranks the phone version | ✅ |
| Section pages for Smoothies, Juices and Teas, each with its own phrase and intro text | Ranks for "green smoothie recipes" etc. | ⬜ next |
| A new recipe every week, older ones updated | Fresh, deep content is what ranks a recipe blog | ⬜ weekly |

---

## 3. Off-page SEO: getting other sites to link to SJT

Links from real, related sites tell Google that SJT is worth showing. The words inside the link (the **anchor text**) tell Google what the page is about, so:

- Ask for a link to **the exact page** it's about, with the **phrase in the link text**, as a normal `<a>` tag:
  `<a href="https://<sjt-domain>/recipes/peach-ginger-smoothie">peach ginger smoothie recipe</a>`
- The page it points to must use the **same words** in its title, heading and text (section 2 makes sure of this).
- Never buy links or swap links in bulk: Google penalises it. A handful of genuine links beats hundreds of junk ones.

| Method | How | Who | Status |
|---|---|---|---|
| **Google Search Console** + **Bing Webmaster Tools** | Verify the domain, submit `sitemap.xml`. Shows the exact searches that found SJT, which is the most important "how did they find us" data | You | ⬜ after domain |
| **Pinterest** | One pin per recipe (tall photo, phrase in the pin title and description, link to the recipe page). Recipes get a lot of their traffic here | You + intern | ⬜ |
| **Nearby spots** | Smoothie bars and tea shops listed on Nearby can link back with "Find us on SJT" | Intern | ⬜ after launch |
| **Guest recipes and collaborations** | Offer a recipe to food, wellness and running blogs, with a link to the matching SJT page | You | ⬜ |
| **Recipe round-ups** | Pitch to "best green smoothie recipes" round-up posts | Intern | ⬜ |
| **Social profiles** (TikTok, YouTube, Instagram, Facebook) | Profile link to the site; each video description links to its recipe page | You | 🟡 footer links ready, add addresses |
| **Newsletter** | Each email links to the new recipe; readers share and link | You | 🟡 signup built, choose service |
| **Press and expert quotes** | Answer journalist requests for drink and recipe quotes (Qwoted, Featured) | You | ⬜ |

---

## 4. Analytics: who comes, how they found SJT, what they read, where they leave

**Admin → Traffic** now has the reports below, counted by SJT's own server. No cookies and no consent banner are needed, and nothing goes to another company.

| Report | What it shows | Status |
|---|---|---|
| Date picker | Last 7 / 30 / 90 days, this month, or any from–to dates, compared with the period before | ✅ |
| Visits | Visits (a visit ends after 30 minutes without a click) | ✅ |
| Unique visitors | Different people per day (see "How visitors are counted") | ✅ |
| Page views, pages per visit, average time on site | Time on site is measured until the visitor leaves the last page | ✅ |
| Bounce rate | Visits that saw only one page | ✅ |
| Top pages | Most viewed, with their views and visitors | ✅ |
| Landing pages | The first page of each visit, with its bounce rate | ✅ |
| Exit pages | The last page before people left | ✅ |
| Where they came from | Search (Google, Bing, DuckDuckGo…), Social (Pinterest, Instagram, TikTok…), Email, Other sites, Direct; plus each site, and campaign tags (`?utm_source=…`) | ✅ |
| Devices and countries | Phone / tablet / desktop; country from Cloudflare (no exact location) | ✅ country on the live site |
| Export | Download the chosen dates as a CSV file for Excel or Google Sheets | ✅ |
| **Search words** | The searches that brought people in | ⬜ Google Search Console (Google no longer tells websites the words) |

**How visitors are counted.** For each page view the server makes a scrambled code from the visitor's internet address, browser type and a secret that changes every day and is then thrown away. The code tells visits apart for that one day. The internet address itself is never saved, and nobody, including us, can turn the code back into it. Someone who comes back on another day counts as a new visitor. This is the same method as privacy-first tools like Plausible and Fathom.

**Google Analytics (optional, later).** GA4 adds more (audiences, funnels, ads) but sets cookies, so the site would need a consent banner in the UK/EU and the privacy page would change. Suggested order: launch with the built-in reports plus **Google Search Console**, then decide on GA4 once there's traffic worth the banner. If chosen, it's one setting (`VITE_SJT_GA_ID`) plus the banner: ⬜.

---

## 5. Domain, hosting, email and tools, in priority order

| Priority | What | Choice | Cost (approx.) | Status |
|---|---|---|---|---|
| **1** | **Domain name** | A short brand name, easy to say and spell, `.com` if possible. Candidates to check: *sjtsips.com*, *sipsjt.com*, *sjtdrinks.com*, *smoothiesjuicestea.com*. A keyword in the domain helps very little now; a memorable brand helps more. Buy at **Cloudflare Registrar** (sold at cost, no markup, free privacy) | ~$10–15 / year | ⬜ |
| **2** | **Hosting** | **Cloudflare Pages** (already set up in the code): the blog is fast worldwide, free HTTPS, deploys when you push to GitHub | Free | 🟡 account needed |
| **3** | **Database and files** | **Cloudflare D1** (shop, accounts, traffic) and **R2** (uploads). Already built | Free tier | 🟡 |
| **4** | **Search tools** | **Google Search Console**, **Bing Webmaster Tools** | Free | ⬜ |
| **5** | **Website email** (sign-in links, receipts) | **Resend** (already built in) | Free tier | 🟡 |
| **6** | **Email newsletter** | **Kit** (made for creators; recipe sequences; free starter plan). Buttondown and Mailchimp also work with the signup box already built | Free to start | 🟡 choose and set |
| **7** | **Your own email address** (hello@domain) | **Cloudflare Email Routing** forwards to your inbox for free; or Google Workspace for a full mailbox | Free / ~$7 a month | ⬜ |
| **8** | **Payments** | **Stripe** (built, test mode) | Per sale | 🟡 |
| **9** | **Maps** | **Mapbox** (built). Restrict the token to the domain | Free tier | 🟡 |
| **10** | **Speed and recipe checks** | PageSpeed Insights, Google Rich Results Test | Free | ⬜ after preview |
| **11** | **Keyword research** | Google Keyword Planner, Google Trends, Pinterest Trends | Free | ⬜ |
| **12** | **Social scheduling and pins** | Canva (pin images), Buffer or Later (scheduling) | Free tiers | ⬜ |

**File transfer (FTP).** Not needed. The site is published by pushing to GitHub; Cloudflare builds and serves it, and Cloudflare Pages has no FTP. Recipes are edited in **Admin → Blog**; photos and files go to R2 through the admin. If a print partner ever asks for files by transfer, use **SFTP** (encrypted) with an account just for them, never plain FTP, which sends passwords unencrypted.

---

## 6. Order of work

1. ✅ Keyword map, 7-place on-page SEO, recipe and breadcrumb data, robots, sitemap, admin SEO check, traffic reports *(this change)*
2. ⬜ Intern: keyword research (step 3) for the 20 published recipes; mark any to change in Admin → SEO
3. ⬜ Buy the domain, set `SJT_SITE_URL`, Cloudflare Pages preview (launch board Phase 1/3/4)
4. ⬜ Search Console + Bing, submit the sitemap, Rich Results Test on 3 recipes
5. ⬜ Section pages: Smoothies, Juices, Teas
6. ⬜ Real photos with descriptive alt text, starting with the top 5 pages in Traffic
7. ⬜ Pinterest pins for every recipe; first outreach for links
8. ⬜ Monthly: Traffic + Search Console review (what's growing, which pages people leave from) → update those pages
