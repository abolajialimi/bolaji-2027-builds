// Admin's Blog section: every recipe, and an editor to write, preview, save as a draft and
// publish. On this Mac a save writes the file in content/recipes (the blog updates at once);
// on the live site it commits the file to GitHub and Cloudflare rebuilds the site.

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import builtRecipes from 'virtual:sjt-recipes';
import { DRINK_TYPES, recipePath, WELLNESS_GOALS, type Recipe } from '../../content/recipe-schema';
import { FILE_NAME, parseRecipe } from '../../content/recipe-parse';
import { emptyRecipeForm, newRecipeFile, slugFrom, recipeFormFrom, recipeImageOk, recipeMarkdown, type IngredientRow, type RecipeForm } from '../../content/recipe-form';
import { RecipePage } from '../RecipePage';
import { SeoChecklist } from './SeoPanel';
import { api } from '../serverApi';

type ListItem = { file: string; id: string; slug?: string; keyword?: string; title: string; type?: string; goal?: string; image?: string; draft: boolean; error?: string };
type ListData = { source: string; live: boolean; recipes: ListItem[] };

const FLASH = 'sjt-admin-recipe-flash';
const stemOf = (file: string) => file.replace(/\.md$/, '');

function setRecipeUrl(stem?: string) {
  history.replaceState(history.state, '', `/admin?section=blog${stem ? `&recipe=${encodeURIComponent(stem)}` : ''}`);
}

export function Blog({ head }: { head: (title: string, children?: ReactNode) => ReactNode }) {
  const [data, setData] = useState<ListData | null>(null);
  const [unavailable, setUnavailable] = useState('');
  const [editing, setEditing] = useState<string | null>(() => new URLSearchParams(window.location.search).get('recipe'));

  const load = () => api<ListData>('/api/admin/recipes').then((result) => {
    if (result.ok) { setData(result.data); setUnavailable(''); } else setUnavailable(result.error);
  });
  useEffect(() => { void load(); }, []);

  const openEditor = (stem: string | null) => { setEditing(stem); setRecipeUrl(stem || undefined); window.scrollTo(0, 0); };

  if (editing && data) {
    return <RecipeEditor
      key={editing} stem={editing === 'new' ? null : editing} list={data} head={head}
      onClose={() => { openEditor(null); void load(); }}
      onCreated={(stem) => { setEditing(stem); setRecipeUrl(stem); void load(); }}
    />;
  }

  // Without an editor on this server, list what was built into the site.
  const rows: ListItem[] = data?.recipes || builtRecipes.map((recipe) => ({ file: `${recipe.id}`, id: recipe.id, title: recipe.title, type: recipe.type, goal: recipe.goal, image: recipe.image, draft: recipe.draft }));
  const drafts = rows.filter((row) => row.draft).length;
  return <>
    {head('Blog', data && <button type="button" className="admin-primary" onClick={() => openEditor('new')}>New recipe</button>)}
    {data
      ? <p className="admin-muted">{rows.length - drafts} published, {drafts} draft{drafts === 1 ? '' : 's'}. Recipes are saved to <strong>{data.source}</strong>. {data.live ? 'Each save is a commit; the live site shows it after Cloudflare rebuilds (about a minute).' : 'The blog on this Mac updates as soon as you save. To put it on the live site, commit and push as usual.'} Drafts never show on the live site.</p>
      : <p className="admin-muted">{unavailable ? `${unavailable} ` : 'Loading… '}Until then, recipes are edited as Markdown files in <code>content/recipes/</code> (how: <code>content/README.md</code>).</p>}
    <div className="admin-table-wrap"><table className="admin-table">
      <thead><tr><th /><th>Recipe</th><th>Type</th><th>Goal</th><th>Status</th></tr></thead>
      <tbody>{[...rows].sort((a, b) => Number(b.draft) - Number(a.draft) || a.file.localeCompare(b.file, 'en', { numeric: true })).map((row) => <tr key={row.file} className={data ? '' : 'static'} onClick={data ? () => openEditor(stemOf(row.file)) : undefined}>
        <td>{row.image && recipeImageOk(row.image) ? <img className="admin-thumb" src={row.image.replace('w=1000', 'w=120')} alt="" loading="lazy" /> : null}</td>
        <td>{data ? <button type="button" className="admin-link">{row.title}</button> : <a href={recipePath(row)} target="_blank" rel="noopener noreferrer">{row.title}</a>}<br /><small className="admin-mono">{data ? row.file : row.id}</small>{row.error && <><br /><small className="admin-error">Can’t be read: {row.error}</small></>}</td>
        <td>{row.type || '—'}</td><td>{row.goal || '—'}</td>
        <td><span className={`admin-badge ${row.error ? 'status-cancelled' : row.draft ? 'status-awaiting-payment' : 'status-delivered'}`}>{row.error ? 'Has a problem' : row.draft ? 'Draft' : 'Published'}</span></td>
      </tr>)}</tbody>
    </table></div>
  </>;
}

type Check = { recipe: Recipe; error?: undefined } | { recipe?: undefined; error: string };

function RecipeEditor({ stem, list, head, onClose, onCreated }: {
  stem: string | null; list: ListData; head: (title: string, children?: ReactNode) => ReactNode;
  onClose: () => void; onCreated: (stem: string) => void;
}) {
  const [form, setForm] = useState<RecipeForm | null>(stem ? null : emptyRecipeForm());
  const [original, setOriginal] = useState('');
  const [sha, setSha] = useState<string | undefined>();
  const [loadError, setLoadError] = useState('');
  const [tab, setTab] = useState<'write' | 'preview'>('write');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(() => {
    // Left by a save just before this Mac's dev server reloaded the page.
    const flash = (() => { try { return JSON.parse(sessionStorage.getItem(FLASH) || 'null') as { text: string; at: number } | null; } catch { return null; } })();
    // Kept (not removed) for 15 seconds: the reload can come after this screen has reopened.
    return flash && Date.now() - flash.at < 15_000 ? { text: flash.text } : null;
  });
  const saving = useRef(false);
  // The preview sets the tab title to the recipe's; put admin's back.
  useEffect(() => { if (tab === 'write') document.title = 'Admin — SJT'; }, [tab]);

  useEffect(() => {
    if (!stem) return;
    void api<{ file: string; source: string; sha?: string }>(`/api/admin/recipes/${encodeURIComponent(stem)}`).then((result) => {
      if (!result.ok) { setLoadError(result.error); return; }
      setForm(recipeFormFrom(result.data.source));
      setOriginal(recipeMarkdown(recipeFormFrom(result.data.source)));
      setSha(result.data.sha);
    });
  }, [stem]);

  const markdown = form ? recipeMarkdown(form) : '';
  const dirty = Boolean(form) && markdown !== original;
  const file = stem ? `${stem}.md` : form ? newRecipeFile(form.title, list.recipes.map((item) => item.file)) : undefined;
  const check: Check = useMemo(() => {
    if (!form || !file) return { error: 'Add a title.' };
    try {
      const recipe = parseRecipe(file, markdown);
      if (!recipeImageOk(recipe.image)) return { error: 'The photo must be a web address starting with https:// or a file in public/ starting with /.' };
      const clash = list.recipes.find((item) => item.file !== file && [item.slug, item.id].some((address) => address === recipe.slug || address === recipe.id));
      if (clash) return { error: `The web address /recipes/${recipe.slug} is already used by “${clash.title}”. Choose another one.` };
      return { recipe };
    } catch (error) {
      return { error: (error as Error).message };
    }
  }, [form, file, markdown, list.recipes]);

  // Leaving with unsaved changes asks first (but not when this Mac reloads after a save).
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { if (!saving.current) event.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (loadError) return <>{head('Recipe')}<p className="checkout-error" role="alert">{loadError}</p><button type="button" className="account-text-button" onClick={onClose}>← All recipes</button></>;
  if (!form) return <>{head('Recipe')}<p className="admin-muted">Loading…</p></>;

  const set = <K extends keyof RecipeForm>(key: K, value: RecipeForm[K]) => setForm({ ...form, [key]: value });
  const setRow = (index: number, patch: Partial<IngredientRow>) => set('ingredients', form.ingredients.map((row, i) => i === index ? { ...row, ...patch } : row));
  const wasDraft = stem ? recipeFormFrom(original).draft : true;

  async function save(draft: boolean) {
    if (!form || !file) return;
    const next = { ...form, draft };
    const source = recipeMarkdown(next);
    let problem: string | undefined;
    try { parseRecipe(file, source); } catch (error) { problem = (error as Error).message; }
    if (problem || check.error) { setMessage({ text: problem || check.error!, error: true }); return; }
    const newStem = stemOf(file);
    const text = !stem ? (draft ? 'Draft saved.' : 'Published.') : draft ? (wasDraft ? 'Draft saved.' : 'Moved to drafts: it’s no longer on the blog.') : wasDraft ? 'Published.' : 'Changes saved.';
    const after = `${text}${list.live ? ' The live site shows it after Cloudflare rebuilds (about a minute).' : ''}`;
    setBusy(true);
    saving.current = true;
    // On this Mac the dev server reloads the page once the file changes: keep our place.
    sessionStorage.setItem(FLASH, JSON.stringify({ text: after, at: Date.now() }));
    if (!stem) setRecipeUrl(newStem);
    const result = await api<{ file: string; sha?: string }>(`/api/admin/recipes/${encodeURIComponent(newStem)}`, { method: 'POST', body: { source, sha, create: !stem } });
    setBusy(false);
    saving.current = false;
    if (!result.ok) {
      sessionStorage.removeItem(FLASH);
      if (!stem) setRecipeUrl('new');
      setMessage({ text: result.error, error: true });
      return;
    }
    setForm(next);
    setOriginal(source);
    setSha(result.data.sha);
    setMessage({ text: after });
    if (!stem) onCreated(newStem);
  }

  const field = (label: string, key: 'title' | 'deck' | 'mood' | 'calories' | 'frequency' | 'imageAlt', hint?: string, options?: { list?: string; max?: number }) => <label className="admin-field">
    <span>{label}</span>
    <input value={form[key]} maxLength={options?.max || 160} list={options?.list} onChange={(event) => set(key, event.target.value)} />
    {hint && <small>{hint}</small>}
  </label>;
  const area = (label: string, key: 'story' | 'ingredientNotes' | 'bodyConnection' | 'steps' | 'swaps' | 'qualityNotes' | 'caution', hint: string, rows = 4) => <label className="admin-field wide">
    <span>{label}</span>
    <textarea rows={rows} value={form[key]} onChange={(event) => set(key, event.target.value)} />
    <small>{hint}</small>
  </label>;
  const moods = [...new Set(list.recipes.map((item) => item.file).length ? builtRecipes.map((recipe) => recipe.category) : [])];

  return <>
    {head(stem ? form.title || 'Recipe' : 'New recipe', <button type="button" className="account-text-button" onClick={() => { if (!dirty || confirm('Leave without saving your changes?')) onClose(); }}>← All recipes</button>)}
    <div className="admin-recipe-bar">
      <span className={`admin-badge ${wasDraft ? 'status-awaiting-payment' : 'status-delivered'}`}>{!stem ? 'Not saved yet' : wasDraft ? 'Draft' : 'Published'}</span>
      <span className="admin-mono">{check.recipe ? recipePath(check.recipe) : file ? `/recipes/${form.slug || file.match(FILE_NAME)?.[2]}` : '/recipes/…'}</span>
      {stem && !wasDraft && <a href={recipePath({ id: stem.replace(/^\d+-/, ''), slug: recipeFormFrom(original).slug })} target="_blank" rel="noopener noreferrer">Open on the blog ↗</a>}
      <div className="admin-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'write'} className={tab === 'write' ? 'active' : ''} onClick={() => setTab('write')}>Write</button>
        <button type="button" role="tab" aria-selected={tab === 'preview'} className={tab === 'preview' ? 'active' : ''} onClick={() => setTab('preview')}>Preview</button>
      </div>
    </div>

    {tab === 'preview'
      ? check.recipe
        ? <div className="admin-recipe-preview" aria-label="Preview of the recipe page"><RecipePage recipe={check.recipe} isSaved={false} onToggleSave={() => undefined} onAddToList={() => undefined} onNavigate={(event) => event.preventDefault()} /></div>
        : <p className="checkout-error" role="alert">Can’t preview yet: {check.error}</p>
      : <div className="admin-recipe-form">
        <fieldset>
          <legend>About the drink</legend>
          {field('Title', 'title', 'Also makes the web address of a new recipe.', { max: 80 })}
          {field('Deck', 'deck', 'One line under the title, e.g. “Peach, orange & a little ginger”.', { max: 120 })}
          <label className="admin-field"><span>Type</span><select value={form.type} onChange={(event) => set('type', event.target.value)}>{DRINK_TYPES.map((type) => <option key={type}>{type}</option>)}</select></label>
          <label className="admin-field"><span>Wellness goal</span><select value={form.goal} onChange={(event) => set('goal', event.target.value)}>{WELLNESS_GOALS.map((goal) => <option key={goal}>{goal}</option>)}</select></label>
          {field('Mood', 'mood', 'A word for the feel, e.g. Bright, Cozy, Fresh.', { list: 'sjt-moods', max: 30 })}
          <datalist id="sjt-moods">{moods.map((mood) => <option key={mood} value={mood} />)}</datalist>
          <label className="admin-field small"><span>Minutes</span><input inputMode="numeric" value={form.time} onChange={(event) => set('time', event.target.value.replace(/\D/g, ''))} /></label>
          <label className="admin-field small"><span>Servings</span><input inputMode="numeric" value={form.servings} onChange={(event) => set('servings', event.target.value.replace(/\D/g, ''))} /></label>
          {field('Calories', 'calories', 'A range per serving, e.g. ~190-240.', { max: 30 })}
          {field('How often', 'frequency', 'e.g. Enjoy as part of a varied breakfast routine.')}
        </fieldset>
        <fieldset>
          <legend>Photo</legend>
          <label className="admin-field wide"><span>Photo address</span><input value={form.image} onChange={(event) => set('image', event.target.value.trim())} placeholder="https://images.unsplash.com/… or /recipes/my-photo.webp" /><small>A web address (https://), or a file you’ve put in <code>public/</code> (starts with /).</small></label>
          {field('Photo description', 'imageAlt', 'What the photo shows, for people who can’t see it.')}
          {form.image && recipeImageOk(form.image) && <img className="admin-recipe-photo" src={form.image} alt="" />}
        </fieldset>
        <fieldset>
          <legend>Search</legend>
          <p className="admin-muted">What readers type into Google to find this recipe. It goes in the page title, web address, heading, links and description (see Admin → SEO).</p>
          <label className="admin-field"><span>Search phrase</span><input value={form.keyword} maxLength={60} placeholder="e.g. peach ginger smoothie" onChange={(event) => {
            const keyword = event.target.value;
            // The address follows the phrase until the recipe is published; after that it stays, so links keep working.
            const follow = wasDraft && (!form.slug || form.slug === slugFrom(form.keyword));
            setForm({ ...form, keyword, ...(follow ? { slug: slugFrom(keyword) } : {}) });
          }} /><small>Plain words, no health claims (“detox”, “cleanse”). One phrase per recipe.</small></label>
          <label className="admin-field"><span>Web address</span><input value={form.slug} maxLength={80} placeholder={file?.match(FILE_NAME)?.[2]} onChange={(event) => set('slug', slugFrom(event.target.value, true))} /><small>{wasDraft ? 'Follows the search phrase. Lowercase words joined by dashes.' : 'Published: changing it breaks links people have already shared and resets its place in Google. Best left as it is.'}</small></label>
          {check.recipe && <SeoChecklist recipe={check.recipe} />}
        </fieldset>
        <fieldset>
          <legend>Ingredients</legend>
          <p className="admin-muted">Amount like 1, 1/2, 1 1/2 or ½. Unit like cup, tablespoon, whole, handful.</p>
          <div className="admin-ingredients">
            {form.ingredients.map((row, index) => <div key={index} className="admin-ingredient">
              <input aria-label={`Ingredient ${index + 1} amount`} placeholder="1" value={row.amount} onChange={(event) => setRow(index, { amount: event.target.value })} />
              <input aria-label={`Ingredient ${index + 1} unit`} placeholder="cup" value={row.unit} onChange={(event) => setRow(index, { unit: event.target.value })} />
              <input aria-label={`Ingredient ${index + 1} name`} placeholder="frozen peaches" value={row.name} onChange={(event) => setRow(index, { name: event.target.value })} />
              <button type="button" className="account-text-button" aria-label={`Remove ingredient ${index + 1}`} disabled={form.ingredients.length === 1} onClick={() => set('ingredients', form.ingredients.filter((_, i) => i !== index))}>Remove</button>
            </div>)}
          </div>
          <button type="button" className="admin-secondary small" onClick={() => set('ingredients', [...form.ingredients, { amount: '', unit: '', name: '' }])}>Add ingredient</button>
        </fieldset>
        <fieldset>
          <legend>The page</legend>
          {area('The story', 'story', 'A few short paragraphs. Leave an empty line between paragraphs.', 5)}
          {area('Why these ingredients', 'ingredientNotes', 'One point per line.')}
          {area('The body connection', 'bodyConnection', 'One paragraph. Food, not medicine: no promises to treat or cure.')}
          {area('Method', 'steps', 'One step per line, in order. Numbers are added for you.', 5)}
          {area('Make it yours', 'swaps', 'Swaps and extras, one per line.')}
          {area('Quality notes', 'qualityNotes', 'One paragraph: choosing and preparing the ingredients.', 3)}
          {area('A gentle caution', 'caution', 'One paragraph: allergies, medicines, who should check first.', 3)}
        </fieldset>
      </div>}

    <div className="admin-recipe-actions">
      {check.error ? <p className="admin-error" role="status">To fix before saving: {check.error}</p> : <p className="admin-muted" role="status">{dirty ? 'Unsaved changes.' : stem ? 'No changes.' : ''}</p>}
      {message && <p className={message.error ? 'checkout-error' : 'admin-ok'} role="alert">{message.text}</p>}
      <div>
        {wasDraft
          ? <>
            <button type="button" className="admin-secondary" disabled={busy || Boolean(check.error) || (!dirty && Boolean(stem))} onClick={() => void save(true)}>{busy ? 'Saving…' : 'Save draft'}</button>
            <button type="button" className="admin-primary" disabled={busy || Boolean(check.error)} onClick={() => { if (confirm(`Publish “${form.title}” on the blog${list.live ? ' (the live site)' : ''}?`)) void save(false); }}>Publish</button>
          </>
          : <>
            <button type="button" className="admin-primary" disabled={busy || Boolean(check.error) || !dirty} onClick={() => void save(false)}>{busy ? 'Saving…' : 'Save changes'}</button>
            <button type="button" className="admin-secondary" disabled={busy || Boolean(check.error)} onClick={() => { if (confirm(`Take “${form.title}” off the blog and keep it as a draft?`)) void save(true); }}>Move to drafts</button>
          </>}
      </div>
    </div>
  </>;
}
