# Progress Checkpoint

**Checkpoint date:** 2026-12-10

## Completed

- Created the documentation roadmap and plans for all nine projects.
- Built four independent React + TypeScript + Vite web MVPs as npm workspaces.
- Added locally bundled fonts so the interfaces do not depend on Google Fonts at runtime.
- Added root scripts for running each app and building all four.
- Updated project docs with MVP status, run commands, privacy notes, and current limitations.

## MVP State

| Project | Current usable flow | Run command | Known boundary |
|---|---|---|---|
| Calculator Suite | Arithmetic, keyboard input, percentages, discount, tax, bill split, temperature and distance conversions | `npm run dev:calculator` | No scientific mode, account, or synced history |
| SJT · Smoothies, Juices & Tea | Separate Blog/Nearby/Shop routes, 12-item blog pagination, 20 categorized recipes, story-first details, saved recipes, shopping list, Mapbox nearby finder with Google/Apple fallback, local-only storefront preview, 3-recipe PDF sampler | `npm run dev:smoothie` | Shop remains locked by default; guide needs editorial review and Stripe/secure delivery; Mapbox token/geography validation, newsletter backend, affiliate links, companion app not configured |
| AI Passport Photo | Local photo crop with common/custom print sizes; A4/Letter multi-copy sheet, PNG/JPG/PDF/direct print; document camera/image scanner with page queue, ordering, grayscale, and portrait/landscape PDF export | `npm run dev:passport` | No AI model or official passport preset database; sizes are generic and not authority approval. Scanner accepts image pages, not existing PDF input |
| Resume Builder | Guided form, live preview, two styles, local draft, print-to-PDF | `npm run dev:resume` | Local browser storage; print layout may span multiple pages |

## Verification

- `npm run build` passes for all four workspaces, including TypeScript checks.
- `npm audit --omit=dev` reported zero production dependency vulnerabilities at this checkpoint.
- Browser smoke checks confirmed calculator arithmetic, recipe filtering and list generation, local photo crop/export, resume live preview/local persistence, and mobile layouts without horizontal overflow.
- Scanner smoke check confirmed two image pages can be added, dimensions displayed, reordered, and exported as a PDF; portrait and landscape source orientation are preserved.
- Photo print-sheet smoke check confirmed 35 × 45 mm maps to 413 × 531 px at 300 DPI, A4/Letter sheet preview and copy count update, and Letter PDF export completes.
- SJT content now follows the story-first recipe template with calorie estimates, frequency, ingredient context, wellness framing, quality notes, swaps, and cautions; goal and drink-type filters are available. No email capture or affiliate tracking backend is connected yet.
- Q2 SJT progress: added eight recipes to reach 20, a sample PDF guide download, and an opt-in Mapbox nearby map/list with Google/Apple fallback, radius/type/open filters, details, and no fabricated ratings/hours. The UI/build are implemented; a URL-restricted token has not been supplied, so live Mapbox search/basemap and launch-area coverage remain untested. Paid fulfillment and guide editorial review also remain outstanding.

## Suggested Next Steps

1. User-test each workflow and replace sample content with validated audience needs.
2. Add focused automated tests for calculator formulas, serving conversions, image crop bounds, and resume form/export behavior.
3. Decide official passport-photo jurisdictions and verify their current requirements before adding presets or AI assistance.
4. Choose whether the smoothie content needs a CMS and whether resume/photo drafts should remain local-only.
5. Initialize Git in this folder and make the first commit when ready; it was not a Git repository at this checkpoint.