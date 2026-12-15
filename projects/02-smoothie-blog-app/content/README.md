# Publishing a recipe

Every recipe on `/recipes` is one Markdown file in `content/recipes/`. To add a post you add a file. No code changes.

You can also write and edit recipes in a form at **/admin → Blog** (with a preview). It saves the same kind of file, checked the same way. See `docs/ACCOUNTS-AND-ADMIN.md`.

## Weekly steps

1. Copy the newest file in `recipes/` and rename it with the next number, for example `21-beet-power.md`.
   - The number sets the order on the blog.
   - The words after the number become the recipe's web address, `/recipes/beet-power`. Don't rename them once a post is live: shared links and saved recipes depend on it.
2. Put `draft: true` in the header while you write. Drafts show in `npm run dev:smoothie` but are left out of the published build.
3. Write the post in the story-first order from [`docs/CONTENT-TEMPLATE.md`](../docs/CONTENT-TEMPLATE.md).
4. When it's ready, delete the `draft: true` line and run `npm run build` (or let your host build it).

If something in a file is wrong, the dev server and the build stop and name the file and the problem. Example: `content/recipes/21-beet-power.md: "goal" must be one of: ...`.

## File layout

```markdown
---
title: Beet Power
deck: Beetroot, orange & ginger
type: Smoothie
mood: Bright
goal: Blood pressure support
time: 5
servings: 1
calories: ~150-180
frequency: 3–4 mornings a week, rotated with the green blends.
image: https://images.unsplash.com/photo-...
imageAlt: A deep red smoothie in a glass beside a halved beetroot
keyword: beet carrot ginger smoothie
slug: beet-carrot-ginger-smoothie
draft: true
---

## The story

A few short paragraphs. Leave a blank line between paragraphs.

## Why these ingredients

- **Beetroot**: naturally rich in nitrates...
- **Orange**: vitamin C and natural sweetness...

## The body connection

One short section of wellness language: "supports", never "cures".

## Ingredients

- 1 | whole | medium beetroot, scrubbed and chopped
- 1/2 | cup | coconut water
- 1 1/2 | teaspoon | fresh ginger, grated

## Method

1. Blend 60–90 seconds until completely smooth.
2. Don't strain. The fiber is part of the point.

## Make it yours

- **Sweeter:** half a banana (adds ~50 calories)

## Quality notes

Where organic matters for this recipe...

## A gentle caution

Who should check with their doctor first...
```

## Header fields

| Field | What to put |
| --- | --- |
| `title` | The recipe name. |
| `deck` | The short line under the title on the card. |
| `type` | `Smoothie`, `Juice` or `Tea`. This drives the drink-type filter. |
| `mood` | Small label on the card, such as `Bright`, `Green`, `Slow start`, `Iced` or `Comfort`. Any word works. |
| `goal` | One of `Blood pressure support`, `Fat loss support`, `Gut health`, `Muscle building`, `Energy`, `Skin` or `Calm mind`. |
| `time` | Minutes, whole number. |
| `servings` | How many glasses the amounts make, whole number. |
| `calories` | An estimate such as `~150-180`. Verify it before publishing. |
| `frequency` | One honest sentence about how often. |
| `image` | An image URL, or a path such as `/images/beet-power.jpg` for a file you put in `public/images/`. |
| `imageAlt` | A description of what the photo actually shows, for screen readers and link previews. Required. With a real photo, name the drink ("Peach ginger smoothie in a glass with sliced peaches"). |
| `keyword` | Optional. The phrase readers search for, e.g. `peach ginger smoothie`. Goes in the page title, heading, links and description (docs/SEO-AND-GROWTH.md). No health claims. |
| `slug` | Optional. The web address: `peach-ginger-smoothie` → `/recipes/peach-ginger-smoothie`. Without it, the name after the number is used. The old address redirects to it. Don't change it once published. |
| `draft` | Optional. `true` keeps the post out of the published site. |

## Ingredients

Each line is `amount | unit | name`, separated by `|`. Keeping the amount apart from the words lets the "Makes" control scale servings and lets the shopping list add things up correctly.

- Amounts can be `1`, `0.5`, `1/2`, `1 1/2` or `½`.
- Use a unit even for whole things: `1 | whole | orange, peeled`, `2 | sprigs | mint`, `1 | pinch | sea salt`.
- Anything after the second `|` is shown as written. Put organic notes there, for example `beetroot (organic if easy)`.

`**bold**` works anywhere in the text and shows as plain text on the site.
