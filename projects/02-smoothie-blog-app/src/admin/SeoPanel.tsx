// Admin → SEO: checks the 7 places a search phrase should appear on every page (title, web
// address, heading, text, link text, image alt text, description) and shows how each page
// looks in Google. The rules are in content/seo.ts; the plan is docs/SEO-AND-GROWTH.md.

import { useState } from 'react';
import builtRecipes from 'virtual:sjt-recipes';
import type { Recipe } from '../../content/recipe-schema';
import { PAGES, recipeChecks, recipeSeo, seoChecks, SEO_PLACES, type PageSeo, type SeoCheck } from '../../content/seo';

const mark = (ok: boolean | null) => ok === null ? '–' : ok ? '✓' : '✗';
const markLabel = (ok: boolean | null) => ok === null ? 'look at the page' : ok ? 'fine' : 'missing';

// How the page shows in Google's results (roughly: Google may shorten or reword it).
export function SearchSnippet({ page }: { page: PageSeo }) {
  return <div className="seo-snippet" aria-label="How it looks in Google">
    <span className="seo-snippet-url">SJT › {page.path.split('/').filter(Boolean).join(' › ') || 'recipes'}</span>
    <strong>{page.title.length > 62 ? `${page.title.slice(0, 60)}…` : page.title}</strong>
    <p>{page.description}</p>
  </div>;
}

function CheckList({ checks }: { checks: SeoCheck[] }) {
  return <ul className="seo-checks">{checks.map((item) => <li key={item.place} className={item.ok === null ? 'hand' : item.ok ? 'ok' : 'bad'}>
    <span aria-label={markLabel(item.ok)}>{mark(item.ok)}</span>
    <strong>{SEO_PLACES.find(([place]) => place === item.place)?.[1]}</strong>
    <em>{item.note}</em>
  </li>)}</ul>;
}

// In the recipe editor: the 7 places for the recipe being written.
export function SeoChecklist({ recipe }: { recipe: Recipe }) {
  const checks = recipeChecks(recipe);
  const passed = checks.filter((item) => item.ok).length;
  return <div className="seo-editor">
    <p className="admin-muted"><strong>{passed} of 7</strong> places use the phrase.</p>
    <CheckList checks={checks} />
    <SearchSnippet page={recipeSeo(recipe)} />
  </div>;
}

type Row = { page: PageSeo; checks: SeoCheck[]; kind: 'Site page' | 'Recipe' | 'Draft' };

export function SeoPanel() {
  const [open, setOpen] = useState<string>();
  const [drafts, setDrafts] = useState(false);
  const site: Row[] = PAGES.filter((page) => page.index && page.keyword).map((page) => ({ page, checks: seoChecks(page), kind: 'Site page' }));
  const recipes: Row[] = builtRecipes.filter((recipe) => drafts || !recipe.draft).map((recipe) => ({ page: recipeSeo(recipe), checks: recipeChecks(recipe), kind: recipe.draft ? 'Draft' : 'Recipe' }));
  const rows = [...site, ...recipes];
  // Two pages with the same phrase compete with each other in Google.
  const phraseCount = new Map<string, number>();
  for (const row of rows) if (row.page.keyword) phraseCount.set(row.page.keyword, (phraseCount.get(row.page.keyword) || 0) + 1);
  const scored = rows.flatMap((row) => row.checks.filter((item) => item.ok !== null));
  const passed = scored.filter((item) => item.ok).length;
  const noPhrase = rows.filter((row) => !row.page.keyword).length;
  const altMissing = recipes.filter((row) => row.checks.find((item) => item.place === 'altText')?.ok === false).length;
  const hidden = PAGES.filter((page) => !page.index);

  return <>
    <p className="admin-muted">Each page has one main search phrase: the words people type into Google. This checks the 7 places it should appear. Recipe phrases are set in <strong>Blog</strong> (open a recipe → Search). The plan, and how to research phrases, is in <code>docs/SEO-AND-GROWTH.md</code>.</p>
    <div className="admin-tiles">
      <div className="admin-tile"><span>Places that use their phrase</span><strong>{scored.length ? Math.round((passed / scored.length) * 100) : 0}%</strong><small>{passed} of {scored.length} checks</small></div>
      <div className="admin-tile"><span>Pages checked</span><strong>{rows.length}</strong><small>{site.length} site pages, {recipes.length} {drafts ? 'recipes and drafts' : 'recipes'}</small></div>
      <div className={`admin-tile ${noPhrase ? 'warn' : ''}`}><span>Without a phrase</span><strong>{noPhrase}</strong><small>{noPhrase ? 'Add one in Blog' : 'Every page has one'}</small></div>
      <div className="admin-tile"><span>Photo descriptions to update</span><strong>{altMissing}</strong><small>When the real photos are taken</small></div>
    </div>
    <div className="admin-filters"><label className="board-check"><input type="checkbox" checked={drafts} onChange={(event) => setDrafts(event.target.checked)} /> Include drafts</label></div>
    <div className="admin-table-wrap">
      <table className="admin-table seo-table">
        <thead><tr><th>Page</th><th>Search phrase</th>{SEO_PLACES.map(([place, label]) => <th key={place} className="seo-col">{label}</th>)}</tr></thead>
        <tbody>{rows.map((row) => {
          const key = row.page.path;
          const shared = row.page.keyword && (phraseCount.get(row.page.keyword) || 0) > 1;
          return [
            <tr key={key} onClick={() => setOpen(open === key ? undefined : key)} className={open === key ? 'open' : ''}>
              <td><button type="button" className="admin-link" aria-expanded={open === key}>{row.page.title.replace(/ · SJT( Shop)?$/, '')}</button><br /><small className="admin-mono">{row.page.path}</small>{row.kind === 'Draft' && <small> · draft</small>}</td>
              <td>{row.page.keyword || <em className="admin-muted">none</em>}{shared && <><br /><small className="seo-warn">Also used by another page</small></>}</td>
              {row.checks.map((item) => <td key={item.place} className={`seo-cell ${item.ok === null ? 'hand' : item.ok ? 'ok' : 'bad'}`} title={item.note}><span aria-label={`${SEO_PLACES.find(([place]) => place === item.place)?.[1]}: ${markLabel(item.ok)}`}>{mark(item.ok)}</span></td>)}
            </tr>,
            open === key && <tr key={`${key}-detail`} className="seo-detail"><td colSpan={9}><div className="seo-detail-grid"><CheckList checks={row.checks} /><SearchSnippet page={row.page} /></div></td></tr>,
          ];
        })}</tbody>
      </table>
    </div>
    <p className="admin-muted">✓ fine · ✗ missing · – look at the page yourself. Not listed by search engines on purpose: {hidden.map((page) => page.path).join(', ')}, and every shop page until the shop opens.</p>
  </>;
}
