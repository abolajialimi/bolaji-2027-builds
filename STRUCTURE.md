# Repository Structure

This repository is the portfolio roadmap and documentation home for the 2027 builds. Each project folder starts with a short brief; implementation code can be added there or split into its own repository when the project needs an independent release cycle.

```text
bolaji-2027-builds/
├── README.md
├── STRUCTURE.md
├── .gitignore
├── package.json
├── package-lock.json
├── shared/
│   └── fonts.css
├── docs/
│   ├── ideas.md
│   ├── progress.md
│   └── skills.md
└── projects/
    ├── 01-calculator-suite/
    │   ├── index.html
    │   ├── package.json
    │   ├── README.md
    │   ├── src/
    │   │   ├── App.tsx
    │   │   ├── main.tsx
    │   │   ├── scanner.css
    │   │   └── style.css
    │   ├── PLAN.md
    │   └── SPEC.md
    │   └── docs/
    │       └── README.md
    ├── 02-smoothie-blog-app/ (SJT · Smoothies, Juices & Tea)
    │   ├── .env.example
    │   ├── index.html
    │   ├── package.json
    │   ├── vite.config.ts            (loads recipes, builds per-recipe pages, serves the checkout API locally)
    │   ├── server/                   (api.ts: every /api address; checkout, email, types, local file store)
    │   ├── functions/api/[[path]].ts (the same server, as a Cloudflare Pages route)
    │   ├── README.md
    │   ├── PLAN.md
    │   ├── content/
    │   │   ├── README.md             (how to publish a recipe)
    │   │   ├── recipe-schema.ts
    │   │   ├── recipe-content.ts
    │   │   ├── recipe-pages.ts
    │   │   ├── shop-catalog.ts       (shop products, options)
    │   │   ├── shop-pricing.ts       (test prices, shipping, order totals)
    │   │   └── recipes/              (one Markdown file per post: 01-sunrise.md …)
    │   ├── src/
    │   │   ├── App.tsx
    │   │   ├── main.tsx
    │   │   ├── RecipePage.tsx
    │   │   ├── ShareDialog.tsx
    │   │   ├── NewsletterSignup.tsx
    │   │   ├── AdvertisePage.tsx
    │   │   ├── PrivacyPage.tsx
    │   │   ├── CommercePages.tsx
    │   │   ├── ProductPage.tsx        # preview product pages at /shop/<product>
    │   │   ├── DesignViewer.tsx       # 3D product preview (three.js, loaded only on product pages)
    │   │   ├── studio/                # design studio: patterns, stickers, renderer, studio panel
    │   │   ├── shop/                  # bag, checkout and order confirmation (shop preview only)
    │   │   ├── account/               # sign-in, My Account, order tracker
    │   │   ├── help/                  # customer service: support form, shipping, returns, order status
    │   │   ├── admin/                 # admin at /admin
    │   │   ├── serverApi.ts           # talking to the server; who is signed in
    │   │   ├── DesignSwatch.tsx       # design sample shown where a product has no photo yet
    │   │   ├── NearbySpotsMapbox.tsx
    │   │   ├── siteConfig.ts
    │   │   ├── icons.tsx
    │   │   └── *.css
    │   └── docs/
    │       ├── README.md
    │       ├── CONTENT-TEMPLATE.md
    │       ├── IDEA.md
    │       └── PLAN.md
    ├── 03-passport-photo/
    │   ├── index.html
    │   ├── package.json
    │   ├── README.md
    │   ├── src/
    │   │   ├── App.tsx
    │   │   ├── main.tsx
    │   │   └── style.css
    │   ├── PLAN.md
    │   └── docs/
    │       └── README.md
    ├── 04-health-companion/README.md
    ├── 05-resume-builder/
    │   ├── index.html
    │   ├── package.json
    │   ├── README.md
    │   ├── src/
    │   │   ├── App.tsx
    │   │   ├── main.tsx
    │   │   └── style.css
    │   ├── PLAN.md
    │   └── docs/
    │       └── README.md
    ├── 06-property-management/README.md
    ├── 07-personal-finance/README.md
    ├── 08-ai-appointments-crm/README.md
    └── 09-ai-document-automation/README.md
```

## Conventions

- Keep the root README focused on the year plan and links; put product detail in the matching project folder.
- The four active web MVPs are npm workspaces. Use the root `dev:*` scripts to run one app, and `npm run build` to verify every app.
- Shared visual assets and styles that are deliberately reused belong in `shared/`; keep product behavior inside its project workspace.
- Use `README.md` for audience, problem, MVP, boundaries, and a short acceptance checklist.
- Use a selected project's `docs/` folder for learning notes, PDFs, source material, and research; keep a short `README.md` index there so its purpose is clear in GitHub.
- Use `PLAN.md` for phased delivery, exit checks, success measures, risks, and open decisions.
- Use `SPEC.md` for behavior that needs to be precise, especially formulas, validation, and test vectors.
- Label unresolved decisions as open questions instead of silently treating guesses as requirements.
- Update the roadmap status when work starts, ships, or is deliberately deferred.
- Keep secrets, local build output, editor state, and generated binaries out of version control.

## Project Lifecycle

1. **Explore:** validate the user problem and rank the smallest useful feature set.
2. **Specify:** write flows, data needs, acceptance checks, and important edge cases.
3. **Build:** deliver one end-to-end path before broadening the product.
4. **Verify:** test calculations and workflows, check accessibility and responsive behavior, and document known limits.
5. **Reflect:** record what shipped and what should change before taking on the next project.