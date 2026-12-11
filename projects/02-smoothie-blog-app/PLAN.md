# SJT · Smoothies, Juices & Tea · Delivery Plan

**Target:** Blog throughout 2027; companion app in Q3

## Outcome

Build an editorially useful blog for smoothies, juices, and tea, then extend its structured content into a companion app for browsing, saving recipes, and making shopping lists.

## Phases

### 1. Establish the recipe format

- Choose the publishing platform and define a structured recipe template.
- Agree on required fields: title, summary, drink type, servings, ingredients, steps, prep time, images, mood tags, and editorial notes.
- Decide how ingredient amounts are represented so serving adjustment can be added without fragile text parsing.
- Create an initial set of recipes and a consistent image and attribution workflow.

**Exit check:** a recipe can be published and displayed consistently using the agreed content model.

### 2. Launch and maintain the blog

- Build responsive article and recipe pages with category browsing and search.
- Add clear navigation, readable typography, image alternatives, and good loading performance.
- Publish on a sustainable cadence throughout the year and use reader feedback to refine categories.
- Review dietary and allergen notes editorially; do not infer safety claims automatically.

**Exit check:** core pages work on mobile, are keyboard accessible, and can be updated without code changes for every post.

### 3. Prepare the app content experience

- Reuse the blog's structured recipe data and identify which content must be available offline.
- Build recipe browsing, detail pages, and saved recipes.
- Add serving adjustment only after ingredient quantities have a structured representation.
- Decide whether shopping lists are local-only or synced; avoid accounts unless sync needs them.

**Exit check:** a user can find a recipe, save it, reopen it, and build a basic ingredient list.

### 4. Q3 app release and iteration

- Test on target devices, including offline/poor-network behavior if supported.
- Verify saved state, links back to full articles, accessibility, and content updates.
- Review feedback and prioritize reading and planning improvements over social features.

**Exit check:** app content stays accurate with the blog and users can manage saved recipes reliably.

## Success Measures

- Blog: returning readers, search-to-recipe engagement, and page performance.
- Content: a sustainable publishing cadence and complete recipe records.
- App: recipe saves, repeat use, and shopping-list completion, measured with privacy-conscious analytics.

## Main Risks

- Blog operations can become burdensome. Prefer a simple editorial workflow and repeatable content template.
- Unstructured ingredient text makes scaling and conversions error-prone. Model quantities and units before adding serving controls.
- Food and allergen information can affect user safety. Keep claims reviewed, specific, and appropriately qualified.

## Decisions to Resolve

- Blog/CMS and app stack.
- Launch audience, content cadence, and initial recipe categories.
- App account and synchronization needs.
- Whether shopping lists are generated in v1 or held for a later app iteration.