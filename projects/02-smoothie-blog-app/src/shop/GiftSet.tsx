// Build a gift set: the customer picks two to six SJT products, one design for the printed
// ones, and writes a card. The set goes in the bag as one line; the server prices it again
// from the items (content/shop-pricing.ts, checkGift). Concept: shop preview only.

import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import { DESIGN_COLLECTIONS, products, type Product, type ProductDetails } from '../../content/shop-catalog';
import { checkGift, GIFT_CARD_LIMITS, GIFT_SET_SIZE, giftable, money, type GiftInput } from '../../content/shop-pricing';
import { GiftCollage, giftThumb, productById } from './giftSummary';
import { NewsletterSignup } from '../NewsletterSignup';
import { addToBag, bagCount, bagItem, updateBagItem, useBag } from './bag';
import { productSetting, useProductSettings } from './settings';

function CardPreview({ to, from, message }: { to: string; from: string; message: string }) {
  return <div className="gift-card-preview" aria-label="Preview of the gift card">
    <span className="gift-card-brand">SJT · Smoothies, Juices &amp; Tea</span>
    {to.trim() && <p className="gift-card-to">For {to.trim()}</p>}
    <p className="gift-card-message">{message.trim() || 'Your message goes here.'}</p>
    {from.trim() && <p className="gift-card-from">— {from.trim()}</p>}
  </div>;
}

type Props = { product: Product & { details: ProductDetails }; onNavigate: (event: MouseEvent<HTMLAnchorElement>) => void };

export function GiftSetPage({ product, onNavigate }: Props) {
  const { details } = product;
  const settings = useProductSettings();
  const bag = useBag();
  const [editing] = useState(() => {
    const line = bagItem(new URLSearchParams(window.location.search).get('edit'));
    return line?.productId === product.id && line.gift ? line : undefined;
  });
  const [items, setItems] = useState<string[]>(() => editing?.gift?.items || []);
  const [design, setDesign] = useState(() => editing?.choices.Design || DESIGN_COLLECTIONS[0]);
  const [card, setCard] = useState(() => editing?.gift?.card || { to: '', from: '', message: '' });
  const [error, setError] = useState('');
  const [added, setAdded] = useState(false);

  useEffect(() => {
    const previous = document.title;
    document.title = `${product.name} — SJT Shop`;
    return () => { document.title = previous; };
  }, [product.name]);

  // What can go in a set: products that are on sale now, with a price.
  const choices = useMemo(() => products.filter((item) => giftable(item.id)).map((item) => ({ item, setting: productSetting(item.id, settings) }))
    .filter(({ setting }) => setting.status === 'available' && setting.price), [settings]);
  const open = productSetting(product.id, settings).status === 'available';
  const total = items.reduce((sum, id) => sum + (productSetting(id, settings).price || 0), 0);
  const count = (id: string) => items.filter((item) => item === id).length;
  const full = items.length >= GIFT_SET_SIZE.max;

  const change = (id: string, by: 1 | -1) => {
    setError('');
    setItems((current) => {
      if (by === 1) return current.length >= GIFT_SET_SIZE.max ? current : [...current, id];
      const at = current.lastIndexOf(id);
      return at < 0 ? current : [...current.slice(0, at), ...current.slice(at + 1)];
    });
  };

  function onAdd() {
    let gift: GiftInput;
    try {
      gift = checkGift({ items, card }, settings).gift;
    } catch (problem) {
      setError((problem as Error).message);
      return;
    }
    const line = { productId: product.id, choices: { Design: design }, quantity: editing?.quantity || 1, gift };
    if (editing) {
      updateBagItem(editing.lineId, line);
      history.pushState({ scrollY: 0 }, '', '/shop/bag');
      window.dispatchEvent(new PopStateEvent('popstate'));
      return;
    }
    addToBag(line);
    setAdded(true);
  }

  const messageLeft = GIFT_CARD_LIMITS.message - card.message.length;

  return <article className="product-page gift-page" aria-labelledby="product-title">
    <nav className="product-breadcrumb" aria-label="Breadcrumb"><a href="/shop" onClick={onNavigate}>Shop</a><span aria-hidden="true">›</span><span>{product.category}</span></nav>

    <div className="product-layout">
      <figure className="product-image gift-preview">
        {items.length
          ? <div className={`gift-preview-items count-${Math.min(items.length, 6)}`}>{items.map((id, index) => <img key={`${id}-${index}`} src={productById(id)?.image || '/shop/cup.webp'} alt={productById(id)?.name || ''} />)}</div>
          : <GiftCollage />}
        <CardPreview {...card} />
        <figcaption>{items.length ? `Your set: ${items.length} item${items.length === 1 ? '' : 's'} and the card. Pictures show the Ankara diamond design.` : 'An example set. Choose your own items on the right.'}</figcaption>
      </figure>

      <div className="product-info">
        <p className="section-kicker">{product.category.toUpperCase()} · {product.stage.toUpperCase()}</p>
        <h1 id="product-title">{product.name}</h1>
        <p className="product-summary">{details.summary}</p>
        <p className="product-price">{items.length ? <><strong>{money(total)}</strong> <span className="test-price">TEST PRICE</span></> : 'The price is the total of the items you choose.'}</p>
        <span className="product-status">CONCEPT · TEST CHECKOUT ONLY</span>

        <fieldset className="product-option gift-step">
          <legend>1. Choose {GIFT_SET_SIZE.min} to {GIFT_SET_SIZE.max} items <span className="gift-count">{items.length} of {GIFT_SET_SIZE.max}</span></legend>
          <ul className="gift-choices">{choices.map(({ item, setting }) => <li key={item.id} className={count(item.id) ? 'chosen' : ''}>
            {item.image ? <img src={item.image} alt="" /> : <span className="bag-thumb-blank" aria-hidden="true" />}
            <span className="gift-choice-name">{item.name}<small>{item.category} · {money(setting.price!)}</small></span>
            <span className="gift-stepper">
              <button type="button" onClick={() => change(item.id, -1)} disabled={!count(item.id)} aria-label={`Remove one ${item.name}`}>−</button>
              <output aria-live="polite" aria-label={`${item.name} in the set`}>{count(item.id)}</output>
              <button type="button" onClick={() => change(item.id, 1)} disabled={full} aria-label={`Add ${item.name}`}>+</button>
            </span>
          </li>)}</ul>
        </fieldset>

        <fieldset className="product-option gift-step">
          <legend>2. Design</legend>
          <p className="gift-hint">Used on every printed item in the set.</p>
          <div className="product-option-values">{DESIGN_COLLECTIONS.map((value) => <button key={value} type="button" className={design === value ? 'selected' : ''} aria-pressed={design === value} onClick={() => setDesign(value)}>{value}</button>)}</div>
        </fieldset>

        <fieldset className="product-option gift-step gift-card-fields">
          <legend>3. Write the card</legend>
          <div className="gift-card-names">
            <label>To <input type="text" maxLength={GIFT_CARD_LIMITS.to} value={card.to} placeholder="e.g. Grace" onChange={(event) => setCard({ ...card, to: event.target.value })} /></label>
            <label>From <input type="text" maxLength={GIFT_CARD_LIMITS.from} value={card.from} placeholder="e.g. Bolaji" onChange={(event) => setCard({ ...card, from: event.target.value })} /></label>
          </div>
          <label>Message
            <textarea rows={4} maxLength={GIFT_CARD_LIMITS.message} value={card.message} placeholder="Happy birthday! Something for your morning smoothie." onChange={(event) => { setError(''); setCard({ ...card, message: event.target.value }); }} />
          </label>
          <span className="gift-hint">{messageLeft} characters left. The card goes in with the gift; prices aren’t shown on it.</span>
        </fieldset>

        {error && <p className="checkout-error" role="alert">{error}</p>}
        {open
          ? <button className="product-buy" type="button" onClick={onAdd}>{editing ? 'Update Bag' : 'Add Gift Set to Bag'}</button>
          : <button className="product-buy" type="button" disabled>Not available right now</button>}
        {editing && <p className="product-editing-note">Editing a gift set in your bag. <a href="/shop/bag" onClick={onNavigate}>Back to bag</a></p>}
        <NewsletterSignup variant="inline" />
      </div>
    </div>

    {added && <div className="bag-added" role="status" aria-live="polite">
      <div className="bag-added-head"><span>✓ Added to Bag</span><button type="button" onClick={() => setAdded(false)} aria-label="Close">×</button></div>
      <div className="bag-added-item">
        <img src={giftThumb({ items, card })} alt="" />
        <div><strong>{product.name}</strong><span>{items.length} items · {design}</span><span>{money(total)}</span></div>
      </div>
      <div className="bag-added-actions"><a href="/shop/bag" onClick={onNavigate}>View Bag ({bagCount(bag)})</a><a className="primary" href="/shop/checkout" onClick={onNavigate}>Checkout</a></div>
    </div>}

    <div className="product-details">
      <section><h2>Details</h2><dl>{details.specs.map((spec) => <div key={spec.label}><dt>{spec.label}</dt><dd>{spec.value}</dd></div>)}</dl></section>
      <section><h2>Care</h2><ul>{details.care.map((item) => <li key={item}>{item}</li>)}</ul></section>
      <section><h2>Made and shipped</h2><p>{details.fulfilment}</p></section>
      <section className="product-launch-list"><h2>Before it goes on sale</h2><p>Visible in preview only. Remove items from <code>toConfirm</code> in <code>content/shop-catalog.ts</code> as they’re done.</p><ul>{details.toConfirm.map((item) => <li key={item}>{item}</li>)}</ul></section>
    </div>
  </article>;
}
