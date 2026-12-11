import { lazy, Suspense, useCallback, useEffect, useState, type MouseEvent } from 'react';
import type { Product, ProductDetails } from '../content/shop-catalog';
import { DesignSwatch } from './DesignSwatch';
import { NewsletterSignup } from './NewsletterSignup';
import { DesignStudio, FlatEditor } from './studio/DesignStudio';
import { defaultSpec, storableSpec, type DesignSpec, type UserImage } from './studio/designSpec';
import { PATTERNS, patternById } from './studio/patterns';
import { STICKERS } from './studio/stickers';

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

function describe(spec: DesignSpec) {
  const bg = spec.background;
  const base = bg.type === 'pattern' ? `the ${patternById(bg.id).name} pattern` : bg.type === 'build' ? 'a pattern you built' : 'your image';
  const texts = spec.items.filter((item) => item.type === 'text' && item.value.trim()).map((item) => item.type === 'text' ? `“${item.value.trim()}”` : '');
  const others = spec.items.filter((item) => item.type !== 'text').length;
  return [base, texts.length ? `text ${texts.join(', ')}` : '', others ? `${others} sticker${others === 1 ? '' : 's'} or image${others === 1 ? '' : 's'}` : ''].filter(Boolean).join(', with ');
}

type Props = { product: Product & { details: ProductDetails }; onNavigate: (event: MouseEvent<HTMLAnchorElement>) => void };

// A preview product page. Nothing can be bought yet: choices are shown so the page
// can be reviewed, but there is no cart or checkout until samples, price and the
// print partner are confirmed.
export function ProductPage({ product, onNavigate }: Props) {
  const { details } = product;
  const [choices, setChoices] = useState<Record<string, string>>(() =>
    Object.fromEntries(details.options.filter((option) => option.values.length > 1).map((option) => [option.name, option.values[0]])));

  useEffect(() => {
    const previous = document.title;
    document.title = `${product.name} — SJT Shop`;
    return () => { document.title = previous; };
  }, [product.name]);

  const [viewerFailed, setViewerFailed] = useState(false);
  const onViewerUnavailable = useCallback(() => setViewerFailed(true), []);
  const [spec, setSpec] = useState<DesignSpec>(() => savedSpec(product.id));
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
        <p className="product-price">{details.plannedPrice ? <>Planned price <strong>{details.plannedPrice}</strong></> : 'Price to be set after samples'}</p>
        <span className="product-status">{product.stage.toUpperCase()} · NOT FOR SALE YET</span>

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

        <button className="product-buy" type="button" disabled>Add to cart · opens {details.launch}</button>
        <NewsletterSignup variant="inline" />
      </div>
    </div>

    <div className="product-details">
      <section><h2>Details</h2><dl>{details.specs.map((spec) => <div key={spec.label}><dt>{spec.label}</dt><dd className={spec.value.startsWith('To confirm') ? 'to-confirm' : ''}>{spec.value}</dd></div>)}</dl></section>
      <section><h2>Care</h2><ul>{details.care.map((item) => <li key={item}>{item}</li>)}</ul></section>
      <section><h2>Made and shipped</h2><p>{details.fulfilment}</p></section>
      <section className="product-launch-list"><h2>Before it goes on sale</h2><p>Visible in preview only. Remove items from <code>toConfirm</code> in <code>content/shop-catalog.ts</code> as they’re done.</p><ul>{details.toConfirm.map((item) => <li key={item}>{item}</li>)}</ul></section>
    </div>
  </article>;
}
