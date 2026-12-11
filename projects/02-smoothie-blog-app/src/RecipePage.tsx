import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { amountText, type Recipe } from '../content/recipe-schema';
import { ShareDialog } from './ShareDialog';
import { NewsletterSignup } from './NewsletterSignup';

type Props = {
  recipe: Recipe;
  isSaved: boolean;
  onToggleSave: () => void;
  onAddToList: (recipe: Recipe, servings: number) => void;
  onNavigate: (event: MouseEvent<HTMLAnchorElement>) => void;
};

export function RecipePage({ recipe, isSaved, onToggleSave, onAddToList, onNavigate }: Props) {
  const [servings, setServings] = useState(recipe.servings);
  const [sharing, setSharing] = useState(false);
  const shareButton = useRef<HTMLButtonElement>(null);
  const closeShare = useCallback(() => {
    setSharing(false);
    shareButton.current?.focus();
  }, []);

  useEffect(() => {
    const previous = document.title;
    document.title = `${recipe.title} — SJT`;
    return () => { document.title = previous; };
  }, [recipe.title]);

  return <article className="recipe-modal recipe-page" aria-labelledby="recipe-page-title">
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
      <section className="recipe-story">
        <div className="story-meta"><span>{recipe.goal}</span><span>{recipe.time} MIN · SERVES {recipe.servings} · {recipe.calories} CAL EST.</span><span>{recipe.frequency}</span></div>
        <h2>The story</h2>{recipe.story.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        <h2>Why these ingredients</h2><ul>{recipe.ingredientNotes.map((note) => <li key={note}>{note}</li>)}</ul>
        <h2>The body connection</h2><p>{recipe.bodyConnection}</p>
      </section>
      <div className="serving-control"><span>MAKES</span><button onClick={() => setServings(Math.max(1, servings - 1))} aria-label="Decrease servings">−</button><strong aria-live="polite">{servings}</strong><button onClick={() => setServings(servings + 1)} aria-label="Increase servings">+</button><span>{recipe.type === 'Tea' ? 'CUPS' : 'GLASSES'}</span></div>
      <div className="ingredient-heading"><h2>What goes in</h2><button onClick={() => onAddToList(recipe, servings)}>Add to list +</button></div>
      <ul className="ingredient-list">{recipe.ingredients.map((ingredient) => <li key={ingredient.name}><span>{ingredient.name}</span><span>{amountText(ingredient.amount * servings / recipe.servings)} {ingredient.unit}</span></li>)}</ul>
      <h2 className="method-heading">The easy bit</h2><ol className="steps-list">{recipe.steps.map((step) => <li key={step}>{step}</li>)}</ol>
      <section className="recipe-notes">
        <h2>Make it yours</h2><ul>{recipe.swaps.map((swap) => <li key={swap}>{swap}</li>)}</ul>
        <h2>Quality notes</h2><p>{recipe.qualityNotes}</p>
        <h2>A gentle caution</h2><p>{recipe.caution}</p>
        <p className="nutrition-disclaimer">Calories are rough estimates, not lab analysis. Check ingredient labels and confirm nutrition values before publishing or relying on them for dietary needs.</p>
      </section>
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
