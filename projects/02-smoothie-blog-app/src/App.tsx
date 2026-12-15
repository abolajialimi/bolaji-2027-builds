import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { ShopLocked, ShopPreview } from './CommercePages';
import recipes from 'virtual:sjt-recipes';
import { WELLNESS_GOALS, ingredientText, OLD_RECIPES_PATH, RECIPES_PATH, recipePath, type Recipe } from '../content/recipe-schema';
import { matchesSearch } from './recipeSearch';
import { RecipeNotFound, RecipePage } from './RecipePage';
import { AdvertisePage } from './AdvertisePage';
import { NewsletterSignup } from './NewsletterSignup';
import { PrivacyPage } from './PrivacyPage';
// Product pages carry the design studio, so they load only when opened.
const ProductPage = lazy(() => import('./ProductPage').then((module) => ({ default: module.ProductPage })));
const GiftSetPage = lazy(() => import('./shop/GiftSet').then((module) => ({ default: module.GiftSetPage })));
import { products } from '../content/shop-catalog';
import { icons } from './icons';
import { socialProfiles } from './siteConfig';

const NearbySpots = lazy(() => import('./NearbySpotsMapbox'));
// Bag, checkout and order pages load Stripe, so they load only when opened.
const BagPage = lazy(() => import('./shop/CheckoutPages').then((module) => ({ default: module.BagPage })));
const CheckoutPage = lazy(() => import('./shop/CheckoutPages').then((module) => ({ default: module.CheckoutPage })));
const OrderPage = lazy(() => import('./shop/CheckoutPages').then((module) => ({ default: module.OrderPage })));
import { bagCount, useBag } from './shop/bag';
import { countPageView, useSession } from './serverApi';
import { pageSeo, productSeo, recipeSeo } from '../content/seo';
import { setPageMeta } from './pageMeta';
// Customer service, account and admin pages (shop preview only), loaded when opened.
const helpPages = () => import('./help/HelpPages');
const ShippingPage = lazy(() => helpPages().then((module) => ({ default: module.ShippingPage })));
const ReturnsPage = lazy(() => helpPages().then((module) => ({ default: module.ReturnsPage })));
const ContactPage = lazy(() => helpPages().then((module) => ({ default: module.ContactPage })));
const OrderStatusPage = lazy(() => helpPages().then((module) => ({ default: module.OrderStatusPage })));
const AccountPage = lazy(() => import('./account/AccountPages').then((module) => ({ default: module.AccountPage })));
const SignInConfirm = lazy(() => import('./account/AccountPages').then((module) => ({ default: module.SignInConfirm })));
const AdminApp = lazy(() => import('./admin/AdminApp').then((module) => ({ default: module.AdminApp })));

const categories = ['Everything', 'Smoothies', 'Juices', 'Tea'];
const goals = ['All goals', ...WELLNESS_GOALS] as const;
const RECIPE_PAGE_SIZE = 12;
const TIME_OPTIONS = [{ max: 0, label: 'Any time' }, { max: 5, label: '5 min or less' }, { max: 10, label: '10 min or less' }] as const;
const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// The index's search and filters live in the address (/recipes?q=ginger&type=tea&goal=calm-mind&time=5),
// so a search can be bookmarked or shared and survives a reload.
function filtersFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const type = categories.find((item) => slug(item) === params.get('type'));
  const goal = WELLNESS_GOALS.find((item) => slug(item) === params.get('goal'));
  const time = TIME_OPTIONS.find((item) => String(item.max) === params.get('time'));
  return { query: (params.get('q') || '').slice(0, 80), category: type || 'Everything', goal: (goal || 'All goals') as (typeof goals)[number], maxTime: time?.max || 0 as number };
}

type ListItem = { text: string; done: boolean };
const LIST_KEY = 'sjt-list-v1';
function initialList(): ListItem[] {
  try {
    const stored = JSON.parse(localStorage.getItem(LIST_KEY) || '[]') as unknown;
    return Array.isArray(stored) ? stored.filter((item): item is ListItem => typeof item?.text === 'string').map((item) => ({ text: item.text.slice(0, 200), done: Boolean(item.done) })).slice(0, 200) : [];
  } catch { return []; }
}
const SCROLL_TO_RECIPES = -1;

function currentPath() {
  return window.location.pathname.replace(/\/+$/, '') || '/';
}

function initialSaved() {
  try { return JSON.parse(localStorage.getItem('sjt-saved') || localStorage.getItem('blender-notes-saved') || '[]') as string[]; }
  catch { return []; }
}

function App() {
  const [pathname, setPathname] = useState(currentPath);
  // Re-renders when only the ?query changes (for example /help/contact → /help/contact?topic=return).
  const [, setSearch] = useState(window.location.search);
  const restoreScroll = useRef<number | null>(null);
  const recipeMatch = pathname.match(/^\/(recipes|blog)\/([^/]+)$/);
  const recipeId = recipeMatch?.[2];
  // Found by its address, or by an old one (/blog/…, /recipes/sunrise), which then moves to the new
  // address. On the live site Cloudflare redirects those first (dist/_redirects); this covers the Mac.
  const oldAddress = Boolean(recipeMatch && `/${recipeMatch[1]}` === OLD_RECIPES_PATH);
  const recipe = recipeId ? recipes.find((item) => item.slug === recipeId) || recipes.find((item) => item.id === recipeId) : undefined;
  const isRecipePage = Boolean(recipeId);
  const isNearbyPage = pathname === '/nearby';
  const shopPage = pathname === '/shop/bag' ? 'bag' : pathname === '/shop/checkout' ? 'checkout' : pathname === '/shop/order' ? 'order' : undefined;
  const productId = shopPage ? undefined : pathname.match(/^\/shop\/([^/]+)$/)?.[1];
  const product = productId ? products.find((item) => item.id === productId && item.details) : undefined;
  const isShopPage = pathname === '/shop' || Boolean(productId) || Boolean(shopPage);
  const bag = useBag();
  const session = useSession();
  useEffect(() => {
    if (recipe && (recipeId !== recipe.slug || oldAddress)) {
      history.replaceState(history.state, '', `${recipePath(recipe)}${window.location.search}${window.location.hash}`);
      setPathname(recipePath(recipe));
    }
    else if (pathname === OLD_RECIPES_PATH) {
      history.replaceState(history.state, '', `${RECIPES_PATH}${window.location.search}${window.location.hash}`);
      setPathname(RECIPES_PATH);
    }
  }, [recipe, recipeId, oldAddress, pathname]);
  // Counted by the SJT server (Admin → Traffic). Waits for an old recipe address to move first.
  useEffect(() => { if (!(recipe && (recipeId !== recipe.slug || oldAddress)) && pathname !== OLD_RECIPES_PATH) countPageView(pathname); }, [pathname, recipe, recipeId, oldAddress]);
  // Title, description and address tags for the page being shown (content/seo.ts).
  useEffect(() => {
    const page = recipe ? recipeSeo(recipe) : product ? productSeo(product) : pageSeo(pathname);
    if (page) setPageMeta(page);
    else if (recipeId) setPageMeta({ path: pathname, title: 'Recipe not found · SJT', description: 'That recipe isn’t here. Find another smoothie, juice or tea recipe on SJT.' });
  }, [pathname, recipe, product, recipeId]);
  const servicePage = ({ '/help/shipping': 'shipping', '/help/returns': 'returns', '/help/contact': 'contact', '/order-status': 'order-status', '/account': 'account', '/account/sign-in': 'sign-in', '/admin': 'admin' } as const)[pathname as '/admin'] as string | undefined;
  const isAdvertisePage = pathname === '/advertise';
  const isPrivacyPage = pathname === '/privacy';
  const isBlogPage = !isNearbyPage && !isShopPage && !isRecipePage && !isAdvertisePage && !isPrivacyPage && !servicePage;
  const commercePreview = import.meta.env.VITE_SJT_COMMERCE_PREVIEW === 'true';
  const startFilters = useMemo(filtersFromUrl, []);
  const [query, setQuery] = useState(startFilters.query);
  const [category, setCategory] = useState<string>(startFilters.category);
  const [goal, setGoal] = useState<(typeof goals)[number]>(startFilters.goal);
  const [maxTime, setMaxTime] = useState<number>(startFilters.maxTime);
  const [recipePage, setRecipePage] = useState(1);
  const [saved, setSaved] = useState<string[]>(initialSaved);
  const [showSaved, setShowSaved] = useState(false);
  const [shoppingItems, setShoppingItems] = useState<ListItem[]>(initialList);
  const [listMessage, setListMessage] = useState('');
  const [shoppingOpen, setShoppingOpen] = useState(false);
  const [guideMessage, setGuideMessage] = useState('');
  const guidePaymentUrl = import.meta.env.VITE_SJT_GUIDE_CHECKOUT_URL as string | undefined;

  const visibleRecipes = useMemo(() => recipes.filter((recipe) => {
    const matchesText = matchesSearch(recipe, query);
    const matchesTime = !maxTime || recipe.time <= maxTime;
    const matchesType = category === 'Everything' || (category === 'Smoothies' && recipe.type === 'Smoothie') || (category === 'Juices' && recipe.type === 'Juice') || (category === 'Tea' && recipe.type === 'Tea');
    const matchesGoal = goal === 'All goals' || recipe.goal === goal;
    return matchesText && (showSaved ? saved.includes(recipe.id) : matchesType && matchesGoal && matchesTime);
  }), [category, goal, maxTime, query, saved, showSaved]);
  const filtering = Boolean(query.trim()) || category !== 'Everything' || goal !== 'All goals' || maxTime > 0 || showSaved;
  // "Start here": the first recipe of each drink, in the order the recipe files are numbered.
  const starters = useMemo(() => (['Smoothie', 'Juice', 'Tea'] as const).map((type) => recipes.find((item) => item.type === type)).filter((item): item is Recipe => Boolean(item)), []);

  useEffect(() => {
    if (!isBlogPage) return;
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (category !== 'Everything') params.set('type', slug(category));
    if (goal !== 'All goals') params.set('goal', slug(goal));
    if (maxTime) params.set('time', String(maxTime));
    const next = `${window.location.pathname}${params.toString() ? `?${params}` : ''}${window.location.hash}`;
    if (next !== `${window.location.pathname}${window.location.search}${window.location.hash}`) history.replaceState(history.state, '', next);
  }, [category, goal, isBlogPage, maxTime, query]);

  useEffect(() => {
    try { localStorage.setItem(LIST_KEY, JSON.stringify(shoppingItems)); } catch { /* storage full or blocked: the list still works for this visit */ }
  }, [shoppingItems]);

  function resetFilters() {
    setQuery(''); setShowSaved(false); setCategory('Everything'); setGoal('All goals'); setMaxTime(0); setRecipePage(1);
  }

  const listText = () => shoppingItems.filter((item) => !item.done).map((item) => `• ${item.text}`).join('\n');
  async function copyList() {
    try { await navigator.clipboard.writeText(`SJT shopping list\n${listText()}`); setListMessage('Copied'); }
    catch { setListMessage('Couldn’t copy'); }
    window.setTimeout(() => setListMessage(''), 2200);
  }
  async function shareList() {
    try { await navigator.share({ title: 'SJT shopping list', text: listText() }); }
    catch (problem) { if ((problem as Error).name !== 'AbortError') void copyList(); }
  }
  const recipePageCount = Math.max(1, Math.ceil(visibleRecipes.length / RECIPE_PAGE_SIZE));
  const currentRecipes = visibleRecipes.slice((recipePage - 1) * RECIPE_PAGE_SIZE, recipePage * RECIPE_PAGE_SIZE);

  function toggleSaved(id: string) {
    setSaved((current) => {
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
      localStorage.setItem('sjt-saved', JSON.stringify(next));
      return next;
    });
  }

  // Moving between the blog and a recipe stays in the page, so filters, search and
  // the blog's scroll position survive the Back button. Each recipe also has its own
  // built HTML page, so links opened fresh or shared still work.
  useEffect(() => {
    history.scrollRestoration = 'manual';
    const onPop = (event: PopStateEvent) => {
      restoreScroll.current = typeof event.state?.scrollY === 'number' ? event.state.scrollY : 0;
      setPathname(currentPath());
      setSearch(window.location.search);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useLayoutEffect(() => {
    if (restoreScroll.current === null) return;
    if (restoreScroll.current === SCROLL_TO_RECIPES) document.getElementById('recipes')?.scrollIntoView();
    else window.scrollTo(0, restoreScroll.current);
    restoreScroll.current = null;
  }, [pathname]);

  function followLink(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const href = event.currentTarget.getAttribute('href');
    if (!href || !/^\/(blog|shop|help|account|order-status|admin)(\/|$|\?)/.test(href)) return;
    event.preventDefault();
    history.replaceState({ ...history.state, scrollY: window.scrollY }, '');
    history.pushState({ scrollY: 0 }, '', href);
    restoreScroll.current = 0;
    setPathname(currentPath());
    setSearch(window.location.search);
  }

  function addToList(recipe: Recipe, servings: number) {
    const next = recipe.ingredients.map((item) => ingredientText(item, servings / recipe.servings));
    setShoppingItems((current) => [...current, ...next.filter((text) => !current.some((item) => item.text === text)).map((text) => ({ text, done: false }))]);
    setShoppingOpen(true);
  }

  async function downloadGuidePreview() {
    setGuideMessage('Preparing your sample…');
    try {
      const { jsPDF } = await import('jspdf');
      const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
      const pageWidth = 210;
      const margin = 18;
      const textWidth = pageWidth - margin * 2;
      const clean = (value: string) => value.normalize('NFKD').replace(/[^\x20-\x7E]/g, '');
      let cursor = 22;
      const addText = (value: string, size = 10, bold = false, gap = 4) => {
        pdf.setFont('helvetica', bold ? 'bold' : 'normal');
        pdf.setFontSize(size);
        const lines = pdf.splitTextToSize(clean(value), textWidth);
        if (cursor + lines.length * size * 0.48 > 278) {
          pdf.addPage();
          cursor = 20;
        }
        pdf.text(lines, margin, cursor);
        cursor += lines.length * size * 0.48 + gap;
      };

      pdf.setTextColor(72, 91, 67);
      addText('SJT · SIP JOURNAL', 11, true, 12);
      addText('The 30-Day Sip Guide', 26, true, 5);
      addText('A story-first collection of smoothies, juices, and tea for everyday routines.', 12, false, 8);
      addText('SAMPLE EDITION · 3 OF 20 RECIPES', 9, true, 12);
      addText('A gentle note', 14, true, 3);
      addText('Wellness goals are editorial categories, not medical advice. No drink diagnoses, treats, or cures a condition. Calorie figures are rough estimates and should be verified before publication.', 9, false, 10);
      addText('A month of variety', 16, true, 4);
      for (let day = 1; day <= 30; day += 1) {
        const recipe = recipes[(day - 1) % recipes.length];
        addText(`Day ${String(day).padStart(2, '0')}  ·  ${recipe.title}  ·  ${recipe.type}`, 9, false, 2);
      }

      for (const recipe of recipes.slice(0, 3)) {
        pdf.addPage();
        cursor = 20;
        const notes = recipe;
        pdf.setTextColor(72, 91, 67);
        addText(`${recipe.type.toUpperCase()} · ${notes.goal.toUpperCase()}`, 9, true, 3);
        addText(recipe.title, 22, true, 3);
        addText(recipe.deck, 11, false, 7);
        addText(`${recipe.time} minutes · Serves ${recipe.servings} · ${notes.calories} calories (estimate)`, 9, true, 3);
        addText(`Frequency: ${notes.frequency}`, 9, false, 6);
        addText('The story', 14, true, 2);
        notes.story.forEach((paragraph) => addText(paragraph, 9, false, 5));
        addText('Why these ingredients', 14, true, 2);
        notes.ingredientNotes.forEach((note) => addText(`- ${note}`, 9, false, 2));
        addText('Ingredients', 14, true, 2);
        recipe.ingredients.forEach((ingredient) => addText(`- ${ingredientText(ingredient)}`, 9, false, 2));
        addText('Method', 14, true, 2);
        recipe.steps.forEach((step, index) => addText(`${index + 1}. ${step}`, 9, false, 2));
        addText('The body connection', 14, true, 2);
        addText(notes.bodyConnection, 9, false, 5);
        addText('Quality & gentle caution', 14, true, 2);
        addText(notes.qualityNotes, 9, false, 3);
        addText(notes.caution, 9, false, 2);
      }

      pdf.save('sjt-30-day-sip-guide-sample.pdf');
      setGuideMessage('Your sample guide is ready. It includes a 30-day rotation and three complete recipes.');
    } catch (error) {
      setGuideMessage(error instanceof Error ? error.message : 'The sample could not be created. Please try again.');
    }
  }

  return <main className="blender-app">
    <header className="site-header">
      <a className="wordmark" href="/recipes" aria-label="SJT home"><span className="wordmark-icon">SJT</span><span>SJT<br /><i>sip journal</i></span></a>
      <nav className="desktop-nav" aria-label="Main navigation"><a href="/recipes" aria-current={isBlogPage || isRecipePage ? 'page' : undefined}>Recipes</a><a href="/nearby" aria-current={isNearbyPage ? 'page' : undefined}>Nearby</a><a className={!commercePreview ? 'locked-nav' : ''} href="/shop" aria-current={isShopPage ? 'page' : undefined}>Shop <small>{commercePreview ? 'PREVIEW' : 'LOCKED'}</small></a>{commercePreview && <a className="bag-link" href="/shop/bag" onClick={followLink} aria-current={shopPage === 'bag' ? 'page' : undefined} aria-label={`Bag, ${bagCount(bag)} item${bagCount(bag) === 1 ? '' : 's'}`}><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" d="M5 8h14l-1 13H6L5 8Z" /><path fill="none" stroke="currentColor" strokeWidth="1.6" d="M9 10V6.5a3 3 0 0 1 6 0V10" /></svg>{bagCount(bag) > 0 && <span>{bagCount(bag)}</span>}</a>}{commercePreview && <a className="bag-link account-link" href="/account" onClick={followLink} aria-current={servicePage === 'account' ? 'page' : undefined} aria-label={session.signedIn ? 'My account' : 'Sign in'}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="3.8" fill="none" stroke="currentColor" strokeWidth="1.6" /><path fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" d="M4.5 20.5c1.2-3.8 4-5.6 7.5-5.6s6.3 1.8 7.5 5.6" /></svg>{session.signedIn && <i className="account-dot" aria-hidden="true" />}</a>}</nav>
      <div className="header-tools">{(isBlogPage || isRecipePage) && shoppingItems.length > 0 && <button className="saved-button list-button" onClick={() => setShoppingOpen(true)} aria-haspopup="dialog" aria-label={`Shopping list, ${shoppingItems.filter((item) => !item.done).length} to get`}>List <span>{String(shoppingItems.filter((item) => !item.done).length).padStart(2, '0')}</span></button>}
      {isBlogPage || isRecipePage ? <button className={`saved-button ${showSaved ? 'selected' : ''}`} onClick={() => { if (isRecipePage) { history.pushState({ scrollY: 0 }, '', RECIPES_PATH); setPathname(RECIPES_PATH); setShowSaved(true); restoreScroll.current = SCROLL_TO_RECIPES; } else setShowSaved(!showSaved); setCategory('Everything'); setGoal('All goals'); setRecipePage(1); }} aria-pressed={isBlogPage && showSaved}>Saved <span>{saved.length.toString().padStart(2, '0')}</span></button> : <a className="saved-button back-to-blog" href="/blog">Back to blog</a>}</div>
    </header>

    {isBlogPage && <>
    <section className="blender-hero" id="top">
      <div className="hero-copy"><h1><span className="section-kicker hero-kicker">SMOOTHIE, JUICE & TEA RECIPES</span>A little good<br />in your <em>glass.</em></h1><p>Blended, pressed, or steeped slowly. Find something lovely to sip.</p><a href="#recipes" className="hero-link">Find your next sip <span>↘</span></a></div>
      <div className="hero-image" role="img" aria-label="Fresh fruit and a smoothie on a sunlit table"><span className="hero-image-note">FIELD NOTES · VOL. 01</span></div>
      <div className="hero-caption"><span>GOOD DRINKS, NO BIG SPEECH.</span><span>01 — {String(recipes.length).padStart(2, '0')}</span></div>
    </section>

    <section className="recipe-section" id="recipes">
      <div className="section-heading"><div><p className="section-kicker">THE RECIPE INDEX</p><h2>{showSaved ? 'Your saved things.' : 'Find a good sip.'}</h2></div><label className="search-box"><span>⌕</span><input type="search" aria-label="Search recipes" placeholder="Search ingredients, goal or mood" value={query} onChange={(event) => { setQuery(event.target.value); setRecipePage(1); }} /><kbd>↵</kbd></label></div>
      <div className="recipe-controls"><div className="category-tabs" role="group" aria-label="Filter by drink type">{categories.map((item) => <button key={item} className={!showSaved && category === item ? 'current' : ''} aria-pressed={!showSaved && category === item} onClick={() => { setCategory(item); setShowSaved(false); setRecipePage(1); }}>{item}</button>)}</div><span className="result-count">{visibleRecipes.length} RECIPES</span></div>
      <div className="goal-controls" role="group" aria-label="Filter by wellness goal"><span>EXPLORE BY</span>{goals.map((item) => <button key={item} className={goal === item ? 'current' : ''} aria-pressed={goal === item} onClick={() => { setGoal(item); setShowSaved(false); setRecipePage(1); }}>{item}</button>)}</div>
      <div className="goal-controls time-controls" role="group" aria-label="Filter by time"><span>TIME</span>{TIME_OPTIONS.map((item) => <button key={item.max} className={maxTime === item.max ? 'current' : ''} aria-pressed={maxTime === item.max} onClick={() => { setMaxTime(item.max); setShowSaved(false); setRecipePage(1); }}>{item.label}</button>)}{filtering && <button className="clear-filters" onClick={resetFilters}>Clear all ×</button>}</div>
      {!filtering && recipePage === 1 && starters.length > 0 && <div className="start-here" aria-labelledby="start-here-title"><p id="start-here-title" className="section-kicker">NEW HERE? START WITH ONE OF EACH</p><div className="start-here-row">{starters.map((item) => <a key={item.id} className="start-card" href={recipePath(item)} onClick={followLink}><img src={item.image.replace(/w=\d+/, 'w=300')} alt="" loading="lazy" /><span><small>{(item.keyword || item.type).toUpperCase()} · {item.time} MIN</small><strong>{item.title}</strong><em>{item.deck}</em></span></a>)}</div></div>}
      {visibleRecipes.length ? <div className="recipe-grid">{currentRecipes.map((recipe, index) => <article className="recipe-card" key={recipe.id} style={{ animationDelay: `${index * 55}ms` }}>
        <a className="recipe-photo" href={recipePath(recipe)} onClick={followLink} aria-label={`${recipe.title}${recipe.keyword ? `: ${recipe.keyword} recipe` : ''}`}><img src={recipe.image} alt={recipe.imageAlt} loading="lazy" /><span className="photo-index">{String((recipePage - 1) * RECIPE_PAGE_SIZE + index + 1).padStart(2, '0')}</span><span className="photo-arrow">↗</span></a>
        <div className="recipe-meta"><span>{recipe.type.toUpperCase()} · {recipe.category.toUpperCase()}</span><span>{recipe.time} MIN</span></div>
        <div className="card-title-row"><a className="recipe-title" href={recipePath(recipe)} onClick={followLink}>{recipe.title}{recipe.keyword && <span className="recipe-keyword">{recipe.keyword}</span>}</a><button className={`save-star ${saved.includes(recipe.id) ? 'is-saved' : ''}`} onClick={() => toggleSaved(recipe.id)} aria-label={saved.includes(recipe.id) ? 'Remove saved recipe' : 'Save recipe'} aria-pressed={saved.includes(recipe.id)}>{saved.includes(recipe.id) ? '★' : '☆'}</button></div>
        <p className="recipe-deck">{recipe.deck}</p>
      </article>)}</div> : <div className="empty-results"><span>{showSaved ? 'Nothing saved yet. Tap ☆ on a recipe to keep it here.' : query.trim() ? `No recipes match “${query.trim()}”${category !== 'Everything' || goal !== 'All goals' || maxTime ? ' with these filters' : ''}.` : 'No recipes match these filters.'}</span><button onClick={resetFilters}>Show all recipes</button></div>}
      {visibleRecipes.length > RECIPE_PAGE_SIZE && <nav className="recipe-pagination" aria-label="Recipe pages"><button disabled={recipePage === 1} onClick={() => { setRecipePage((current) => Math.max(1, current - 1)); document.getElementById('recipes')?.scrollIntoView({ behavior: 'smooth' }); }}>← Previous</button><span>PAGE {recipePage} OF {recipePageCount} · SHOWING {(recipePage - 1) * RECIPE_PAGE_SIZE + 1}–{Math.min(recipePage * RECIPE_PAGE_SIZE, visibleRecipes.length)} OF {visibleRecipes.length}</span><button disabled={recipePage === recipePageCount} onClick={() => { setRecipePage((current) => Math.min(recipePageCount, current + 1)); document.getElementById('recipes')?.scrollIntoView({ behavior: 'smooth' }); }}>Next →</button></nav>}
    </section>

    <NewsletterSignup />

    <section className="notebook-band" id="note"><div className="notebook-index">A NOTE FROM THE KITCHEN<br />NO. 001</div><p>It doesn’t need to be complicated<br />to be <em>worth making.</em></p><span>Keep the good bits. Leave the rest.</span></section>
    </>}
    {isAdvertisePage && <AdvertisePage />}
    {isPrivacyPage && <PrivacyPage />}
    {isRecipePage && (recipe ? <RecipePage key={recipe.id} recipe={recipe} isSaved={saved.includes(recipe.id)} onToggleSave={() => toggleSaved(recipe.id)} onAddToList={addToList} onNavigate={followLink} /> : <RecipeNotFound onNavigate={followLink} />)}
    {isNearbyPage && <div className="standalone-page"><Suspense fallback={<section className="nearby-loading">Loading nearby discovery…</section>}><NearbySpots onNavigate={followLink} /></Suspense></div>}
    {isShopPage && (!commercePreview ? <ShopLocked /> : shopPage ? <Suspense fallback={<div className="product-page-loading">Loading…</div>}>{shopPage === 'bag' ? <BagPage onNavigate={followLink} /> : shopPage === 'checkout' ? <CheckoutPage onNavigate={followLink} /> : <OrderPage onNavigate={followLink} />}</Suspense> : productId ? (product?.details ? <Suspense fallback={<div className="product-page-loading">Loading…</div>}>{product.id === 'gift-set' ? <GiftSetPage key={window.location.search} product={{ ...product, details: product.details }} onNavigate={followLink} /> : <ProductPage key={product.id + window.location.search} product={{ ...product, details: product.details }} onNavigate={followLink} />}</Suspense> : <section className="recipe-missing"><p className="section-kicker">SJT SHOP</p><h1>We couldn’t find that product.</h1><p>It may not have a page yet.</p><a href="/shop" onClick={followLink}>← Back to the shop</a></section>) : <ShopPreview onDownloadGuideSample={downloadGuidePreview} guideMessage={guideMessage} checkoutUrl={guidePaymentUrl} onNavigate={followLink} />)}
    {servicePage && (!commercePreview ? <ShopLocked /> : <Suspense fallback={<div className="product-page-loading">Loading…</div>}>
      {servicePage === 'shipping' && <ShippingPage onNavigate={followLink} />}
      {servicePage === 'returns' && <ReturnsPage onNavigate={followLink} />}
      {servicePage === 'contact' && <ContactPage key={window.location.search} onNavigate={followLink} />}
      {servicePage === 'order-status' && <OrderStatusPage onNavigate={followLink} />}
      {servicePage === 'account' && <AccountPage onNavigate={followLink} />}
      {servicePage === 'sign-in' && <SignInConfirm />}
      {servicePage === 'admin' && <AdminApp onNavigate={followLink} />}
    </Suspense>)}
    {commercePreview && servicePage !== 'admin' && <nav className="footer-service" aria-labelledby="footer-service-heading">
      <h2 id="footer-service-heading">Customer service</h2>
      <a href="/account" onClick={followLink}>My Account</a>
      <a href="/help/contact" onClick={followLink}>Customer Support</a>
      <a href="/help/shipping" onClick={followLink}>Shipping &amp; Delivery</a>
      <a href="/help/returns" onClick={followLink}>Returns &amp; Exchanges Policy</a>
      <a href="/help/contact?topic=return" onClick={followLink}>Start a Return or Exchange</a>
      <a href="/order-status" onClick={followLink}>Check Order Status</a>
      <a href="/help/contact?topic=feedback" onClick={followLink}>Send Feedback</a>
    </nav>}
    <footer className="site-footer" id="about"><a className="wordmark" href="/recipes" aria-label="SJT home"><span className="wordmark-icon">SJT</span><span>SJT<br /><i>sip journal</i></span></a><span>Smoothies, juices & tea, made with care.</span><nav className="footer-links" aria-label="Follow and work with SJT"><a href="/advertise">Advertise</a><a href="/privacy">Privacy</a>{socialProfiles.map((profile) => <a key={profile.network} className="footer-social" href={profile.url} target="_blank" rel="noopener noreferrer" aria-label={`SJT on ${profile.name} (opens in a new tab)`}>{icons[profile.network]}</a>)}</nav><span>© 2027 · SJT by Apinke Studio</span></footer>

    {(isBlogPage || isRecipePage) && shoppingOpen && <div className="drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setShoppingOpen(false); }}><aside className="shopping-drawer" role="dialog" aria-modal="true" aria-labelledby="shopping-heading"><button className="modal-close" onClick={() => setShoppingOpen(false)} aria-label="Close shopping list">×</button><p className="section-kicker">A LITTLE LIST</p><h2 id="shopping-heading">Market things.</h2><p className="drawer-copy">{shoppingItems.length ? 'Kept on this device until you clear it. Tick things off as you shop.' : 'Add ingredients from any recipe with “Add to shopping list”.'}</p>{shoppingItems.length > 0 && <><ul>{shoppingItems.map((item) => <li key={item.text} className={item.done ? 'done' : ''}><label><input type="checkbox" checked={item.done} onChange={() => setShoppingItems((current) => current.map((entry) => entry.text === item.text ? { ...entry, done: !entry.done } : entry))} /><span>{item.text}</span></label><button className="list-remove" onClick={() => setShoppingItems((current) => current.filter((entry) => entry.text !== item.text))} aria-label={`Remove ${item.text}`}>×</button></li>)}</ul>
      <div className="list-actions"><button onClick={copyList}>{listMessage || 'Copy list'}</button>{typeof navigator.share === 'function' && <button onClick={shareList}>Share</button>}{shoppingItems.some((item) => item.done) && <button onClick={() => setShoppingItems((current) => current.filter((item) => !item.done))}>Remove ticked</button>}</div>
      <button className="clear-list" onClick={() => setShoppingItems([])}>Clear list</button></>}</aside></div>}
  </main>;
}

export default App;