import { useState, type MouseEvent } from 'react';
import { DesignSwatch } from './DesignSwatch';
import { productPath, products, type ShopCategory as ProductCategory } from '../content/shop-catalog';
import { GIFT_SET_ID, money, soldOut } from '../content/shop-pricing';
import { GiftCollage } from './shop/giftSummary';
import { productSetting, useProductSettings } from './shop/settings';

type ShopCategory = 'Everything' | ProductCategory;


const categories: ShopCategory[] = ['Everything', 'Gifts', 'Drinkware', 'Kitchen', 'Apparel', 'Accessories', 'Pantry', 'Paper', 'Art'];
const pageSize = 12;

export function ShopLocked() {
  return <section className="shop-locked"><p className="section-kicker">SJT MARKET · NOT OPEN YET</p><h1>A good thing<br /><em>takes its time.</em></h1><p>We’re preparing the first SJT collection and checking production samples before anything is offered.</p><div className="shop-lock-rule"><span>COMING IN PHASES</span><strong>Drinkware · tea &amp; pantry · recipe book · artwork</strong></div><div className="shop-lock-links"><a href="/blog">Back to the journal ↗</a><a href="/nearby">Find a good sip nearby ↗</a></div></section>;
}

export function ShopPreview({
  onDownloadGuideSample,
  guideMessage,
  checkoutUrl,
  onNavigate,
}: {
  onDownloadGuideSample: () => void;
  guideMessage: string;
  checkoutUrl?: string;
  onNavigate: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const [category, setCategory] = useState<ShopCategory>('Everything');
  const [page, setPage] = useState(1);
  const settings = useProductSettings();
  // Products hidden in admin don't show in the shop.
  const filtered = products.filter((product) => (category === 'Everything' || product.category === category) && productSetting(product.id, settings).status !== 'hidden');
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageProducts = filtered.slice((page - 1) * pageSize, page * pageSize);

  return <div className="shop-preview">
    <section className="shop-preview-hero"><div className="shop-preview-copy"><p className="section-kicker">PRIVATE PREVIEW · COMMERCE BUILD</p><h1>Objects for<br /><em>the good ritual.</em></h1><p>A first look at the things we’re developing around your favorite daily sip. Products stay in preview until samples, pricing, and fulfillment are ready.</p><span className="preview-badge">NOT FOR SALE · DEVELOPMENT VIEW</span></div><div className="shop-preview-image" role="img" aria-label="A calm collection of cups and printed objects for the kitchen" /></section>

    <section className="digital-guide-product"><div><p className="section-kicker">DIGITAL · Q2</p><h2>The 30-Day Sip Guide</h2><p>Twenty recipes, a four-week rotation, and story-first notes for smoothies, juices, and tea.</p><span>20 RECIPES · PDF SAMPLE AVAILABLE</span></div><div className="guide-preview-actions"><button onClick={onDownloadGuideSample}>Download 3-recipe sample ↓</button>{checkoutUrl ? <a href={checkoutUrl} target="_blank" rel="noreferrer">Purchase · $9 ↗</a> : <button disabled title="Stripe checkout and secure delivery are not configured">Purchase · $9 · not connected</button>}{guideMessage && <small role="status">{guideMessage}</small>}</div></section>

    <section className="shop-catalog" aria-labelledby="shop-catalog-title"><div className="shop-catalog-heading"><div><p className="section-kicker">THE FIRST COLLECTIONS</p><h2 id="shop-catalog-title">Still taking shape.</h2></div><span>{filtered.length} CONCEPTS</span></div><div className="shop-category-tabs" role="group" aria-label="Filter concepts">{categories.map((item) => <button key={item} className={category === item ? 'active' : ''} aria-pressed={category === item} onClick={() => { setCategory(item); setPage(1); }}>{item}</button>)}</div><div className="shop-product-grid">{pageProducts.map((product) => <article className="shop-product" key={product.id}><div className="shop-product-image">{product.id === GIFT_SET_ID ? <GiftCollage /> : product.image ? <img src={product.image} alt={product.imageAlt || ''} loading="lazy" /> : <DesignSwatch />}<span>{product.stage.toUpperCase()}</span></div><div className="shop-product-meta"><span>{product.category.toUpperCase()}</span><span>{(() => { const setting = productSetting(product.id, settings); return product.id === GIFT_SET_ID ? (setting.status === 'available' ? 'BUILD YOUR OWN · TEST' : 'COMING SOON') : setting.status === 'available' && setting.price ? (soldOut(product.id, settings) ? 'SOLD OUT' : `${money(setting.price)} · TEST`) : 'COMING SOON'; })()}</span></div><h3>{product.name}</h3><p>{product.description}</p>{product.details ? <a className="shop-product-link" href={productPath(product.id)} onClick={onNavigate}>{product.id === GIFT_SET_ID ? 'Build your gift set →' : 'View product details →'}</a> : <button disabled>Product details · not open</button>}</article>)}</div>{pageCount > 1 && <div className="shop-pagination"><button disabled={page === 1} onClick={() => setPage(page - 1)}>← Previous</button><span>Page {page} of {pageCount} · {pageSize} items per page</span><button disabled={page === pageCount} onClick={() => setPage(page + 1)}>Next →</button></div>}<p className="shop-preview-note">Preview visibility is a development convenience, not access control. Keep the commerce preview flag off in production until launch is ready.</p></section>
  </div>;
}