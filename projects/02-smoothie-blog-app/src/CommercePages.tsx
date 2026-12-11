import { useState } from 'react';

type ShopCategory = 'Everything' | 'Drinkware' | 'Paper' | 'Art';

type Product = {
  id: string;
  name: string;
  category: Exclude<ShopCategory, 'Everything'>;
  description: string;
  image: string;
  imageAlt: string;
  timing: string;
};

const products: Product[] = [
  { id: 'cup', name: 'The everyday tumbler', category: 'Drinkware', description: 'A print-on-demand cup with a wrap designed for the daily blend.', image: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=900&q=85', imageAlt: 'Reusable drink bottle for everyday use', timing: 'Q3 · DEVELOPMENT' },
  { id: 'mug', name: 'The slow tea mug', category: 'Drinkware', description: 'A ceramic companion for steeped things and quiet starts.', image: 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=900&q=85', imageAlt: 'Ceramic cups arranged on a table', timing: 'Q3 · DEVELOPMENT' },
  { id: 'coasters', name: 'Table notes coasters', category: 'Art', description: 'A small surface for fruit color, abstract forms, and a resting glass.', image: 'https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?auto=format&fit=crop&w=900&q=85', imageAlt: 'Colorful art and home objects', timing: 'Q4 · CONCEPT' },
  { id: 'recipe-book', name: 'The SJT recipe book', category: 'Paper', description: 'A print-on-demand collection shaped from the journal recipes.', image: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=900&q=85', imageAlt: 'Open books on a shelf', timing: 'Q4 · CONCEPT' },
  { id: 'recipe-cards', name: 'A little recipe deck', category: 'Paper', description: 'Kitchen-friendly cards with the story, ingredients, and method together.', image: 'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=85', imageAlt: 'Notebook and writing tools on a desk', timing: 'Q4 · CONCEPT' },
  { id: 'canvas', name: 'Fruit study no. 01', category: 'Art', description: 'A bright print from the SJT fruit and abstract design family.', image: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?auto=format&fit=crop&w=900&q=85', imageAlt: 'Framed colorful artwork on a wall', timing: 'Q4 · CONCEPT' },
];

const categories: ShopCategory[] = ['Everything', 'Drinkware', 'Paper', 'Art'];
const pageSize = 12;

export function ShopLocked() {
  return <section className="shop-locked"><p className="section-kicker">SJT MARKET · NOT OPEN YET</p><h1>A good thing<br /><em>takes its time.</em></h1><p>We’re preparing the first SJT collection and checking production samples before anything is offered.</p><div className="shop-lock-rule"><span>COMING IN PHASES</span><strong>Drinkware · recipe book · artwork</strong></div><div className="shop-lock-links"><a href="/blog">Back to the journal ↗</a><a href="/nearby">Find a good sip nearby ↗</a></div></section>;
}

export function ShopPreview({
  onDownloadGuideSample,
  guideMessage,
  checkoutUrl,
}: {
  onDownloadGuideSample: () => void;
  guideMessage: string;
  checkoutUrl?: string;
}) {
  const [category, setCategory] = useState<ShopCategory>('Everything');
  const [page, setPage] = useState(1);
  const filtered = products.filter((product) => category === 'Everything' || product.category === category);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageProducts = filtered.slice((page - 1) * pageSize, page * pageSize);

  return <div className="shop-preview">
    <section className="shop-preview-hero"><div className="shop-preview-copy"><p className="section-kicker">PRIVATE PREVIEW · COMMERCE BUILD</p><h1>Objects for<br /><em>the good ritual.</em></h1><p>A first look at the things we’re developing around your favorite daily sip. Products stay in preview until samples, pricing, and fulfillment are ready.</p><span className="preview-badge">NOT FOR SALE · DEVELOPMENT VIEW</span></div><div className="shop-preview-image" role="img" aria-label="A calm collection of cups and printed objects for the kitchen" /></section>

    <section className="digital-guide-product"><div><p className="section-kicker">DIGITAL · Q2</p><h2>The 30-Day Sip Guide</h2><p>Twenty recipes, a four-week rotation, and story-first notes for smoothies, juices, and tea.</p><span>20 RECIPES · PDF SAMPLE AVAILABLE</span></div><div className="guide-preview-actions"><button onClick={onDownloadGuideSample}>Download 3-recipe sample ↓</button>{checkoutUrl ? <a href={checkoutUrl} target="_blank" rel="noreferrer">Purchase · $9 ↗</a> : <button disabled title="Stripe checkout and secure delivery are not configured">Purchase · $9 · not connected</button>}{guideMessage && <small role="status">{guideMessage}</small>}</div></section>

    <section className="shop-catalog" aria-labelledby="shop-catalog-title"><div className="shop-catalog-heading"><div><p className="section-kicker">THE FIRST COLLECTIONS</p><h2 id="shop-catalog-title">Still taking shape.</h2></div><span>{filtered.length} CONCEPTS</span></div><div className="shop-category-tabs" role="group" aria-label="Filter concepts">{categories.map((item) => <button key={item} className={category === item ? 'active' : ''} aria-pressed={category === item} onClick={() => { setCategory(item); setPage(1); }}>{item}</button>)}</div><div className="shop-product-grid">{pageProducts.map((product) => <article className="shop-product" key={product.id}><div className="shop-product-image"><img src={product.image} alt={product.imageAlt} loading="lazy" /><span>{product.timing}</span></div><div className="shop-product-meta"><span>{product.category.toUpperCase()}</span><span>PREVIEW</span></div><h3>{product.name}</h3><p>{product.description}</p><button disabled>Product details · not open</button></article>)}</div>{pageCount > 1 && <div className="shop-pagination"><button disabled={page === 1} onClick={() => setPage(page - 1)}>← Previous</button><span>Page {page} of {pageCount} · {pageSize} items per page</span><button disabled={page === pageCount} onClick={() => setPage(page + 1)}>Next →</button></div>}<p className="shop-preview-note">Preview visibility is a development convenience, not access control. Keep the commerce preview flag off in production until launch is ready.</p></section>
  </div>;
}