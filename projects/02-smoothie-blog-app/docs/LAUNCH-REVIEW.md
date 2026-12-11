# SJT — content review before going live

Tick each item once you've read it and are happy, or note what to change. Nothing here is
live yet: the site is on GitHub and on your Mac only. View everything at
http://localhost:5177 while you review.

Prepared Dec 11, 2026.

## 1. Things I found that need fixing

- [ ] **Two recipes have a broken photo link:** *Soft green morning* (`13-avocado-lime.md`) and
      *Pineapple on ice* (`17-pineapple-press.md`). The photo address no longer exists, so the
      page shows no picture. Choose a replacement photo for each.
- [ ] **Placeholder photos are shared between recipes.** Several recipes use the same stock photo,
      and some photos don't match the drink (for example *Ruby hour* shows a pale green drink).
      Replace with your own photos where you can:
      - 01 *The slow morning* and 04 *Somewhere warm*
      - 02 *Garden at noon*, 09 *Ruby root juice* and draft 22
      - 03 *Berry after rain* and 15 *Strawberry garden*
      - 05 *A little cocoa* and 16 *Cherry after hours*
      - 06 *Ruby hour* and draft 21
      - 10 *Mint, steeped slowly*, 11 *Ginger after rain* and 19 *Rooibos by the window*
      - 12 *Hibiscus in the afternoon* and 20 *Apple peel simmer*
      - 14 *Mango, slow and golden* and 18 *Red summer glass*
- [ ] **"Q2" shows on the Nearby page** ("Q2 · OUT IN THE NEIGHBORHOOD"). That's a planning label,
      not something readers need. Suggest replacing it with just "OUT IN THE NEIGHBORHOOD".

## 2. Recipes (20 published, 2 drafts)

For each recipe, read the story, the "why these ingredients" and "body connection" sections,
and the caution. Check:

- wellness wording only ("supports healthy blood pressure"), never cure or treatment claims
- calories: shown as estimates; confirm or soften any you're unsure of
- how often to enjoy it, servings and time look right
- the photo matches the drink

| # | Recipe | Read | Notes |
|---|---|---|---|
| 01 | The slow morning | [ ] | |
| 02 | Garden at noon | [ ] | |
| 03 | Berry after rain | [ ] | |
| 04 | Somewhere warm | [ ] | |
| 05 | A little cocoa | [ ] | |
| 06 | Ruby hour | [ ] | photo doesn't match |
| 07 | Citrus on the counter | [ ] | |
| 08 | The green press | [ ] | |
| 09 | Ruby root juice | [ ] | |
| 10 | Mint, steeped slowly | [ ] | |
| 11 | Ginger after rain | [ ] | |
| 12 | Hibiscus in the afternoon | [ ] | |
| 13 | Soft green morning | [ ] | broken photo |
| 14 | Mango, slow and golden | [ ] | |
| 15 | Strawberry garden | [ ] | |
| 16 | Cherry after hours | [ ] | |
| 17 | Pineapple on ice | [ ] | broken photo |
| 18 | Red summer glass | [ ] | |
| 19 | Rooibos by the window | [ ] | |
| 20 | Apple peel simmer | [ ] | |
| 21 | Beet Power (draft, not published) | [ ] | needs real photo and calorie check, then remove `draft: true` |
| 22 | Green Lime-Lemon (draft, not published) | [ ] | needs real photo and calorie check, then remove `draft: true` |

Recipe files are in `content/recipes/`. How to edit them: `content/README.md`.

## 3. Pages

- [ ] **Blog home** (`/blog`): headline, introduction, filters, the "optional" email box
      (only appears once an email service is set up)
- [ ] **Recipe pages** (`/blog/<recipe>`): layout, share button, save star
- [ ] **Nearby** (`/nearby`): wording, the "Q2" label above, results in your area
- [ ] **Advertise** (`/advertise`): the offers and "How we work" text. Shows "Advertising
      enquiries open soon" until you give an advertising email address
- [ ] **Privacy** (`/privacy`): read it fully. It's dated December 2026 and has no contact
      email until you give one. It describes Mapbox (map), the email service, and the design
      studio. Check it matches how you'll run the site
- [ ] **Footer:** Advertise and Privacy links. Social icons appear only once profile links are
      added
- [ ] **Shop** (`/shop`): stays **locked** on the live site ("A good thing takes its time").
      Read that page's wording. The preview with products and the design studio is for you only

## 4. Settings to decide before going live

- [ ] Host (Cloudflare Pages recommended) and domain name
- [ ] Restrict the Mapbox token to your web addresses (also in `docs/PLAN.md`)
- [ ] Advertising email and contact email (`VITE_SJT_ADVERT_EMAIL`, `VITE_SJT_CONTACT_EMAIL`)
- [ ] Email service for the newsletter, or leave the signup box hidden for now
- [ ] Make sure the shop preview setting (`VITE_SJT_COMMERCE_PREVIEW`) is **not** set on the
      live site
