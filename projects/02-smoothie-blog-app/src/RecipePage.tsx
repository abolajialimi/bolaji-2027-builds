import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import recipes from 'virtual:sjt-recipes';
import { ingredientParts, recipePath, type Recipe } from '../content/recipe-schema';
import { ShareDialog } from './ShareDialog';
import { NewsletterSignup } from './NewsletterSignup';

type Props = {
  recipe: Recipe;
  isSaved: boolean;
  onToggleSave: () => void;
  onAddToList: (recipe: Recipe, servings: number) => void;
  onNavigate: (event: MouseEvent<HTMLAnchorElement>) => void;
};

// Words in ingredient names that say nothing about the drink ("ripe", "fresh", "juiced").
const FILLER = new Set(['fresh', 'ripe', 'frozen', 'cold', 'hot', 'water', 'cup', 'cored', 'juiced', 'peeled', 'chopped', 'sliced', 'small', 'large', 'baby', 'plain', 'and', 'or', 'of', 'the', 'a', 'to', 'taste', 'optional', 'ice', 'cubes', 'honey']);
const keyWords = (recipe: Recipe) => new Set(recipe.ingredients.flatMap((item) => item.name.toLowerCase().split(/[^a-z]+/)).filter((word) => word.length > 2 && !FILLER.has(word)));

// Three recipes worth trying next: same goal counts most, then same drink, then shared ingredients.
function relatedTo(recipe: Recipe) {
  const mine = keyWords(recipe);
  return recipes
    .filter((item) => item.id !== recipe.id)
    .map((item) => {
      const shared = [...keyWords(item)].filter((word) => mine.has(word)).length;
      return { item, score: (item.goal === recipe.goal ? 3 : 0) + (item.type === recipe.type ? 2 : 0) + Math.min(shared, 3) };
    })
    .sort((a, b) => b.score - a.score || recipes.indexOf(a.item) - recipes.indexOf(b.item))
    .slice(0, 3)
    .map(({ item }) => item);
}

type WakeLock = { release: () => Promise<void> };

export function RecipePage({ recipe, isSaved, onToggleSave, onAddToList, onNavigate }: Props) {
  const [servings, setServings] = useState(recipe.servings);
  const [sharing, setSharing] = useState(false);
  const [hadIngredients, setHadIngredients] = useState<number[]>([]);
  const [doneSteps, setDoneSteps] = useState<number[]>([]);
  const [kitchen, setKitchen] = useState(false);
  const [kitchenNote, setKitchenNote] = useState('');
  const wakeLock = useRef<WakeLock | null>(null);
  const shareButton = useRef<HTMLButtonElement>(null);
  const closeShare = useCallback(() => {
    setSharing(false);
    shareButton.current?.focus();
  }, []);
  const scale = servings / recipe.servings;
  const related = relatedTo(recipe);
  const position = recipes.findIndex((item) => item.id === recipe.id);
  const next = recipes[(position + 1) % recipes.length];

  useEffect(() => {
    const previous = document.title;
    document.title = `${recipe.title} — SJT`;
    return () => { document.title = previous; };
  }, [recipe.title]);

  // Kitchen mode: larger text, and the screen stays on while the page is open (where the
  // browser allows it). The browser lets go of the lock when the tab is hidden, so it's
  // asked for again when the reader comes back.
  useEffect(() => {
    if (!kitchen) return;
    const lockApi = (navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<WakeLock> } }).wakeLock;
    let cancelled = false;
    const acquire = async () => {
      if (!lockApi || document.visibilityState !== 'visible') return;
      try {
        const lock = await lockApi.request('screen');
        if (cancelled) { void lock.release(); return; }
        wakeLock.current = lock;
        setKitchenNote('Your screen will stay on while this page is open.');
      } catch {
        setKitchenNote('Your screen may still turn off: this browser didn’t allow keeping it on.');
      }
    };
    if (!lockApi) setKitchenNote('Your screen may still turn off: this browser can’t keep it on.');
    void acquire();
    const onVisible = () => { if (document.visibilityState === 'visible') void acquire(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      void wakeLock.current?.release().catch(() => undefined);
      wakeLock.current = null;
    };
  }, [kitchen]);

  const toggle = (list: number[], index: number) => list.includes(index) ? list.filter((item) => item !== index) : [...list, index];

  function jumpToRecipe(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    document.getElementById('ingredients')?.scrollIntoView({ block: 'start' });
    document.getElementById('ingredients-title')?.focus({ preventScroll: true });
  }

  return <article className={`recipe-modal recipe-page ${kitchen ? 'kitchen-mode' : ''}`} aria-labelledby="recipe-page-title">
    <img className="modal-image" src={recipe.image} alt={recipe.imageAlt} />
    <div className="modal-content">
      <a className="recipe-page-back" href="/blog" onClick={onNavigate}>← All recipes</a>
      <p className="section-kicker">{recipe.type.toUpperCase()} · {recipe.category.toUpperCase()} · {recipe.time} MIN</p>
      <div className="recipe-page-title-row">
        <h1 id="recipe-page-title">{recipe.title}</h1>
        <div className="recipe-page-actions">
          <button ref={shareButton} className="share-button" onClick={() => setSharing(true)} aria-haspopup="dialog"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>Share</button>
          <button className={`save-star ${isSaved ? 'is-saved' : ''}`} onClick={onToggleSave} aria-label={isSaved ? 'Remove saved recipe' : 'Save recipe'} aria-pressed={isSaved}>{isSaved ? '★' : '☆'}</button>
        </div>
      </div>
      <p className="modal-deck">{recipe.deck}</p>
      <div className="recipe-at-a-glance">
        <ul aria-label="At a glance">
          <li><strong>{recipe.time} min</strong><span>to make</span></li>
          <li><strong>{recipe.servings}</strong><span>{recipe.type === 'Tea' ? (recipe.servings === 1 ? 'cup' : 'cups') : (recipe.servings === 1 ? 'glass' : 'glasses')}</span></li>
          <li><strong>{recipe.ingredients.length}</strong><span>ingredients</span></li>
          <li><strong>{recipe.goal}</strong><span>goal</span></li>
        </ul>
        <a className="jump-to-recipe" href="#ingredients" onClick={jumpToRecipe}>Jump to recipe ↓</a>
      </div>
      <section className="recipe-story">
        <div className="story-meta"><span>{recipe.goal}</span><span>{recipe.time} MIN · SERVES {recipe.servings} · {recipe.calories} CAL EST.</span><span>{recipe.frequency}</span></div>
        <h2>The story</h2>{recipe.story.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        <h2>Why these ingredients</h2><ul>{recipe.ingredientNotes.map((note) => <li key={note}>{note}</li>)}</ul>
        <h2>The body connection</h2><p>{recipe.bodyConnection}</p>
      </section>

      <section id="ingredients" className="recipe-make" aria-labelledby="ingredients-title">
        <div className="kitchen-bar">
          <button className={`kitchen-toggle ${kitchen ? 'on' : ''}`} onClick={() => { setKitchen(!kitchen); setKitchenNote(''); }} aria-pressed={kitchen}>
            <span aria-hidden="true">{kitchen ? '◉' : '○'}</span> Kitchen mode
          </button>
          <span className="kitchen-hint">{kitchen ? kitchenNote || 'Bigger text, and the screen stays on.' : 'Bigger text, and the screen stays on while you make it.'}</span>
        </div>
        <div className="serving-control"><span>MAKES</span><button onClick={() => setServings(Math.max(1, servings - 1))} aria-label="Decrease servings">−</button><strong aria-live="polite">{servings}</strong><button onClick={() => setServings(servings + 1)} aria-label="Increase servings">+</button><span>{recipe.type === 'Tea' ? 'CUPS' : 'GLASSES'}</span></div>
        <div className="ingredient-heading"><h2 id="ingredients-title" tabIndex={-1}>What goes in</h2><button onClick={() => onAddToList(recipe, servings)}>Add to shopping list +</button></div>
        <p className="tick-hint">Tap to tick things off as you go.</p>
        <ul className="ingredient-list checkable">{recipe.ingredients.map((ingredient, index) => {
          const { quantity, name } = ingredientParts(ingredient, scale);
          const done = hadIngredients.includes(index);
          return <li key={ingredient.name} className={done ? 'done' : ''}><label><input type="checkbox" checked={done} onChange={() => setHadIngredients(toggle(hadIngredients, index))} /><span className="ingredient-quantity">{quantity}</span> <span className="ingredient-name">{name}</span></label></li>;
        })}</ul>
        <h2 className="method-heading">The easy bit</h2>
        <ol className="steps-list checkable">{recipe.steps.map((step, index) => {
          const done = doneSteps.includes(index);
          return <li key={step} className={done ? 'done' : ''}><label><input type="checkbox" checked={done} onChange={() => setDoneSteps(toggle(doneSteps, index))} aria-label={`Step ${index + 1} done`} /><span className="step-number" aria-hidden="true">{index + 1}</span><span>{step}</span></label></li>;
        })}</ol>
        {doneSteps.length === recipe.steps.length && <p className="steps-finished" role="status">All done. Enjoy your {recipe.type === 'Tea' ? 'cup' : 'glass'}.</p>}
      </section>

      <section className="recipe-notes">
        <h2>Make it yours</h2><ul>{recipe.swaps.map((swap) => <li key={swap}>{swap}</li>)}</ul>
        <h2>Quality notes</h2><p>{recipe.qualityNotes}</p>
        <h2>A gentle caution</h2><p>{recipe.caution}</p>
        <p className="nutrition-disclaimer">Calories are rough estimates, not lab analysis. Check ingredient labels and confirm nutrition values before publishing or relying on them for dietary needs.</p>
      </section>

      {related.length > 0 && <section className="recipe-related" aria-labelledby="related-title">
        <p className="section-kicker">KEEP SIPPING</p>
        <h2 id="related-title">You might also like</h2>
        <div className="related-grid">{related.map((item) => <a key={item.id} className="related-card" href={recipePath(item.id)} onClick={onNavigate}>
          <img src={item.image.replace(/w=\d+/, 'w=500')} alt="" loading="lazy" />
          <span className="related-meta">{item.type.toUpperCase()} · {item.time} MIN</span>
          <strong>{item.title}</strong>
          <span className="related-why">{item.goal === recipe.goal ? `Also for ${item.goal.toLowerCase()}` : item.deck}</span>
        </a>)}</div>
        {next && next.id !== recipe.id && <a className="next-recipe" href={recipePath(next.id)} onClick={onNavigate}><span>NEXT RECIPE</span><strong>{next.title} →</strong></a>}
      </section>}
      <NewsletterSignup variant="inline" />
    </div>
    {sharing && <ShareDialog recipe={recipe} onClose={closeShare} />}
  </article>;
}

export function RecipeNotFound({ onNavigate }: { onNavigate: (event: MouseEvent<HTMLAnchorElement>) => void }) {
  useEffect(() => {
    const previous = document.title;
    document.title = 'Recipe not found — SJT';
    return () => { document.title = previous; };
  }, []);
  return <section className="recipe-missing">
    <p className="section-kicker">THE RECIPE INDEX</p>
    <h1>We couldn’t find that recipe.</h1>
    <p>It may have been renamed or not published yet.</p>
    <a href="/blog" onClick={onNavigate}>← All recipes</a>
  </section>;
}
