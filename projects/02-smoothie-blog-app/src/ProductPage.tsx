import { lazy, Suspense, useCallback, useEffect, useState, type MouseEvent } from 'react';
import type { Product, ProductDetails } from '../content/shop-catalog';
import { DesignSwatch } from './DesignSwatch';
import { NewsletterSignup } from './NewsletterSignup';
import { DesignStudio, FlatEditor } from './studio/DesignStudio';
import { defaultSpec, PRINT_AREAS, renderDesign, storableSpec, type DesignSpec, type UserImage } from './studio/designSpec';
import type { PreviewKind } from '../content/shop-catalog';
import { money, stockKey, stockLeft, stockNeeds } from '../content/shop-pricing';
import { productSetting, useProductSettings } from './shop/settings';
import { addToBag, bagCount, bagItem, updateBagItem, useBag, type BagItem } from './shop/bag';
import { PATTERNS, patternById } from './studio/patterns';
import { STICKERS } from './studio/stickers';
import { api } from './serverApi';

// The 3D preview is loaded only when a page needs it, so the rest of SJT stays light.
const DesignViewer = lazy(() => import('./DesignViewer'));

const storageKey = (id: string) => `sjt-design-v1-${id}`;

// A design saved on this device for this product, if it still makes sense.
function savedSpec(id: string): DesignSpec {
  try {
    const raw = localStorage.getItem(storageKey(id));
    if (!raw) return defaultSpec();
    const spec = JSON.parse(raw) as DesignSpec;
    const bg = spec.background;
    const backgroundOk = bg && ((bg.type === 'pattern' && PATTERNS.some((p) => p.id === bg.id) && Array.isArray(bg.palette) && bg.palette.length === 5)
      || (bg.type === 'build' && bg.motif?.kind === 'sticker' && STICKERS.some((s) => s.id === bg.motif.id)));
    if (!backgroundOk || !Array.isArray(spec.items)) return defaultSpec();
    return { background: bg, items: spec.items.filter((item) => item.type === 'text' || (item.type === 'sticker' && STICKERS.some((s) => s.id === item.id))) };
  } catch {
    return defaultSpec();
  }
}

// A small picture of the design for the bag and order summary.
function designThumb(kind: PreviewKind, spec: DesignSpec) {
  const area = PRINT_AREAS[kind];
  const canvas = document.createElement('canvas');
  const scale = 240 / Math.max(area.w, area.h);
  canvas.width = Math.round(area.w * scale);
  canvas.height = Math.round(area.h * scale);
  renderDesign(canvas, spec);
  try { return canvas.toDataURL('image/jpeg', 0.8); } catch { return undefined; }
}

// The finished design at print size, for printing. Only made for designs with the customer's
// own images: SJT can rebuild every other design from its description.
function printFile(kind: PreviewKind, spec: DesignSpec) {
  const area = PRINT_AREAS[kind];
  const canvas = document.createElement('canvas');
  canvas.width = area.w;
  canvas.height = area.h;
  renderDesign(canvas, spec);
  try {
    for (const quality of [0.92, 0.82, 0.7]) {
      const file = canvas.toDataURL('image/jpeg', quality);
      if (file.length < 1_800_000) return file;
    }
  } catch { /* the canvas couldn't be read */ }
  return undefined;
}

async function uploadPrintFile(kind: PreviewKind, spec: DesignSpec) {
  const dataUrl = printFile(kind, spec);
  if (!dataUrl) return undefined;
  const result = await api<{ id: string }>('/api/uploads', { body: { dataUrl } });
  return result.ok ? result.data.id : undefined;
}

const usesOwnImages = (spec: DesignSpec) => spec.background.type === 'image'
  || (spec.background.type === 'build' && spec.background.motif.kind === 'image')
  || spec.items.some((item) => item.type === 'image');

function describe(spec: DesignSpec) {
  const bg = spec.background;
  const base = bg.type === 'pattern' ? `the ${patternById(bg.id).name} pattern` : bg.type === 'build' ? 'a pattern you built' : 'your image';
  const texts = spec.items.filter((item) => item.type === 'text' && item.value.trim()).map((item) => item.type === 'text' ? `“${item.value.trim()}”` : '');
  const others = spec.items.filter((item) => item.type !== 'text').length;
  return [base, texts.length ? `text ${texts.join(', ')}` : '', others ? `${others} sticker${others === 1 ? '' : 's'} or image${others === 1 ? '' : 's'}` : ''].filter(Boolean).join(', with ');
}

type Props = { product: Product & { details: ProductDetails }; onNavigate: (event: MouseEvent<HTMLAnchorElement>) => void };

// A preview product page with a test checkout (shop preview only). Prices are test prices
// until samples, costs and the print partner are confirmed.
// Opened from the bag as /shop/<id>?edit=<line>, it edits that bag item instead.
export function ProductPage({ product, onNavigate }: Props) {
  const { details } = product;
  const [editing] = useState<BagItem | undefined>(() => {
    const line = bagItem(new URLSearchParams(window.location.search).get('edit'));
    return line?.productId === product.id ? line : undefined;
  });
  const [choices, setChoices] = useState<Record<string, string>>(() => editing ? { ...editing.choices } :
    Object.fromEntries(details.options.filter((option) => option.values.length > 1).map((option) => [option.name, option.values[0]])));
  const bag = useBag();
  const allSettings = useProductSettings();
  const setting = productSetting(product.id, allSettings);
  const price = setting.status === 'available' ? setting.price : undefined;
  // Stock for the choices made, less what's already in the bag (made to order: no limit).
  const left = stockLeft(product.id, choices, allSettings);
  const inBag = left === undefined ? 0 : stockNeeds(bag.filter((item) => item.lineId !== editing?.lineId), allSettings).get(stockKey(product.id, choices, allSettings).key)?.quantity || 0;
  const canAdd = left === undefined || left - inBag >= (editing?.quantity || 1);
  const [added, setAdded] = useState<BagItem | null>(null);
  const [savingDesign, setSavingDesign] = useState(false);
  useEffect(() => {
    if (!added) return;
    const id = window.setTimeout(() => setAdded(null), 9000);
    return () => window.clearTimeout(id);
  }, [added]);

  useEffect(() => {
    const previous = document.title;
    document.title = `${product.name} — SJT Shop`;
    return () => { document.title = previous; };
  }, [product.name]);

  const [viewerFailed, setViewerFailed] = useState(false);
  const onViewerUnavailable = useCallback(() => setViewerFailed(true), []);
  const [spec, setSpec] = useState<DesignSpec>(() => editing?.spec || savedSpec(product.id));
  const [selected, setSelected] = useState<string | null>(null);
  const [images, setImages] = useState<UserImage[]>([]);
  const designable = Boolean(details.preview);

  // Keep the design on this device so it's still there next visit (images excepted).
  useEffect(() => {
    if (!designable) return;
    const id = window.setTimeout(() => {
      try { localStorage.setItem(storageKey(product.id), JSON.stringify(storableSpec(spec))); } catch { /* storage full or blocked: designing still works */ }
    }, 400);
    return () => window.clearTimeout(id);
  }, [spec, designable, product.id]);

  function bagLine(): Omit<BagItem, 'lineId'> {
    const kind = details.preview;
    // Only the choices shown on the page (the studio replaces the simple design and text choices).
    const picked = Object.fromEntries(Object.entries(choices).filter(([name, value]) => value.trim() && options.some((option) => option.name === name)));
    if (!kind) return { productId: product.id, choices: picked, quantity: editing?.quantity || 1 };
    return {
      productId: product.id, choices: picked, quantity: editing?.quantity || 1,
      spec: storableSpec(spec), usesOwnImages: usesOwnImages(spec), designNote: describe(spec).replace(/^the /, '').replace(/^./, (c) => c.toUpperCase()).slice(0, 280), thumb: designThumb(kind, spec),
    };
  }

  async function onAdd() {
    const line = bagLine();
    if (line.usesOwnImages && details.preview) {
      setSavingDesign(true);
      line.printFileId = await uploadPrintFile(details.preview, spec);
      setSavingDesign(false);
    }
    if (editing) {
      updateBagItem(editing.lineId, line);
      history.pushState({ scrollY: 0 }, '', '/shop/bag');
      window.dispatchEvent(new PopStateEvent('popstate'));
      return;
    }
    setAdded(addToBag(line));
  }

  const showViewer = designable && !viewerFailed;
  const photo = product.image ? <img src={product.image} alt={product.imageAlt || ''} /> : <DesignSwatch />;
  // The studio replaces the simple design and name choices on products that have it.
  const options = details.options.filter((option) => !designable || (option.name !== 'Design' && !option.text));

  return <article className="product-page" aria-labelledby="product-title">
    <nav className="product-breadcrumb" aria-label="Breadcrumb"><a href="/shop" onClick={onNavigate}>Shop</a><span aria-hidden="true">›</span><span>{product.category}</span></nav>

    <div className="product-layout">
      <figure className={`product-image ${designable ? 'with-studio' : ''}`}>
        {showViewer && details.preview
          ? <Suspense fallback={<div className="design-viewer design-viewer-loading">Loading 3D preview…</div>}><DesignViewer kind={details.preview} spec={spec} description={describe(spec)} blankColour={choices['Shirt colour']} onUnavailable={onViewerUnavailable} /></Suspense>
          : photo}
        {designable && details.preview && <FlatEditor kind={details.preview} spec={spec} onChange={setSpec} selected={selected} onSelect={setSelected} />}
        <figcaption>{showViewer
          ? '3D preview: shape and proportions are approximate until the samples arrive.'
          : viewerFailed ? '3D preview isn’t available in this browser; the flat view shows your design.'
          : product.image ? 'Placeholder photo. Real sample photos coming before launch.' : 'No photo yet. Real sample photos coming before launch.'}</figcaption>
      </figure>

      <div className="product-info">
        <p className="section-kicker">{product.category.toUpperCase()} · COMING {details.launch.toUpperCase()}</p>
        <h1 id="product-title">{product.name}</h1>
        <p className="product-summary">{details.summary}</p>
        <p className="product-price">{price ? <><strong>{money(price)}</strong> <span className="test-price">TEST PRICE</span></> : details.plannedPrice ? <>Planned price <strong>{details.plannedPrice}</strong></> : 'Price to be set after samples'}</p>
        <span className="product-status">{product.stage.toUpperCase()} · TEST CHECKOUT ONLY</span>

        {options.map((option) => <fieldset key={option.name} className="product-option">
          <legend>{option.name}{choices[option.name] ? <span>: {choices[option.name]}</span> : null}</legend>
          {option.text
            ? <input className="product-option-text" type="text" maxLength={option.text.maxLength} placeholder={option.text.placeholder} value={choices[option.name] || ''} aria-label={option.name} onChange={(event) => setChoices((current) => ({ ...current, [option.name]: event.target.value }))} />
            : option.values.length > 1
            ? <div className="product-option-values">{option.values.map((value) => <button key={value} type="button" className={choices[option.name] === value ? 'selected' : ''} aria-pressed={choices[option.name] === value} onClick={() => setChoices((current) => ({ ...current, [option.name]: value }))}>{value}</button>)}</div>
            : <p>{option.values[0] || option.note}</p>}
          {(option.values.length > 1 || option.text) && option.note && <p>{option.note}</p>}
        </fieldset>)}

        {designable && details.preview && <DesignStudio kind={details.preview} spec={spec} onChange={setSpec} selected={selected} onSelect={setSelected} images={images} onImagesChange={setImages} />}

        {price && left !== undefined && <p className={`product-stock ${left === 0 ? 'out' : left <= 5 ? 'low' : ''}`} role="status">{left === 0 ? 'Sold out' : left <= 5 ? `Only ${left} left` : 'In stock'}{inBag > 0 && left > 0 ? ` · ${inBag} in your bag` : ''}</p>}
        {price && !canAdd
          ? <button className="product-buy" type="button" disabled>{left === 0 ? 'Sold out' : `All ${left} are in your bag`}</button>
          : price
          ? <button className="product-buy" type="button" onClick={() => void onAdd()} disabled={savingDesign}>{savingDesign ? 'Saving your design…' : editing ? 'Update Bag' : 'Add to Bag'}</button>
          : <button className="product-buy" type="button" disabled>{setting.status === 'hidden' ? 'Not available right now' : `Coming soon · ${details.launch}`}</button>}
        {editing && <p className="product-editing-note">Editing an item in your bag. <a href="/shop/bag" onClick={onNavigate}>Back to bag</a></p>}
        <NewsletterSignup variant="inline" />
      </div>
    </div>

    {added && <div className="bag-added" role="status" aria-live="polite">
      <div className="bag-added-head"><span>✓ Added to Bag</span><button type="button" onClick={() => setAdded(null)} aria-label="Close">×</button></div>
      <div className="bag-added-item">
        {added.thumb ? <img src={added.thumb} alt="" /> : product.image ? <img src={product.image} alt="" /> : <span className="bag-thumb-blank" />}
        <div><strong>{product.name}</strong>{Object.entries(added.choices).map(([name, value]) => <span key={name}>{name}: {value}</span>)}<span>{money(price || 0)}</span></div>
      </div>
      <div className="bag-added-actions"><a href="/shop/bag" onClick={onNavigate}>View Bag ({bagCount(bag)})</a><a className="primary" href="/shop/checkout" onClick={onNavigate}>Checkout</a></div>
    </div>}

    <div className="product-details">
      <section><h2>Details</h2><dl>{details.specs.map((spec) => <div key={spec.label}><dt>{spec.label}</dt><dd className={spec.value.startsWith('To confirm') ? 'to-confirm' : ''}>{spec.value}</dd></div>)}</dl></section>
      <section><h2>Care</h2><ul>{details.care.map((item) => <li key={item}>{item}</li>)}</ul></section>
      <section><h2>Made and shipped</h2><p>{details.fulfilment}</p></section>
      <section className="product-launch-list"><h2>Before it goes on sale</h2><p>Visible in preview only. Remove items from <code>toConfirm</code> in <code>content/shop-catalog.ts</code> as they’re done.</p><ul>{details.toConfirm.map((item) => <li key={item}>{item}</li>)}</ul></section>
    </div>
  </article>;
}
