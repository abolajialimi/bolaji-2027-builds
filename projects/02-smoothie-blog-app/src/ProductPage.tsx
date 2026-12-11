import { lazy, Suspense, useCallback, useEffect, useState, type MouseEvent } from 'react';
import { DesignSwatch } from './DesignSwatch';
import { isSampleDesign } from './designWraps';

// The 3D preview is loaded only when a page needs it, so the rest of SJT stays light.
const DesignViewer = lazy(() => import('./DesignViewer'));
import type { Product, ProductDetails } from '../content/shop-catalog';
import { NewsletterSignup } from './NewsletterSignup';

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
  const design = choices.Design || '';
  const name = choices['Name or short text'] || '';
  const showViewer = Boolean(details.preview && design && !viewerFailed);
  const photo = product.image
    ? <img src={product.image} alt={product.imageAlt || ''} />
    : <DesignSwatch design={design || undefined} />;

  return <article className="product-page" aria-labelledby="product-title">
    <nav className="product-breadcrumb" aria-label="Breadcrumb"><a href="/shop" onClick={onNavigate}>Shop</a><span aria-hidden="true">›</span><span>{product.category}</span></nav>

    <div className="product-layout">
      <figure className="product-image">
        {showViewer && details.preview
          ? <Suspense fallback={<div className="design-viewer design-viewer-loading">Loading 3D preview…</div>}><DesignViewer kind={details.preview} design={design} name={name} blankColour={choices['Shirt colour']} onUnavailable={onViewerUnavailable} /></Suspense>
          : photo}
        <figcaption>{showViewer
          ? <>3D preview. {isSampleDesign(design) ? 'The pattern is a sample of the design style; the finished artwork replaces it.' : 'Shape and proportions are approximate.'} Real sample photos coming before launch.</>
          : product.image ? 'Placeholder photo. Real sample photos coming before launch.' : 'No photo yet. Real sample photos coming before launch.'}</figcaption>
      </figure>

      <div className="product-info">
        <p className="section-kicker">{product.category.toUpperCase()} · COMING {details.launch.toUpperCase()}</p>
        <h1 id="product-title">{product.name}</h1>
        <p className="product-summary">{details.summary}</p>
        <p className="product-price">{details.plannedPrice ? <>Planned price <strong>{details.plannedPrice}</strong></> : 'Price to be set after samples'}</p>
        <span className="product-status">{product.stage.toUpperCase()} · NOT FOR SALE YET</span>

        {details.options.map((option) => <fieldset key={option.name} className="product-option">
          <legend>{option.name}{choices[option.name] ? <span>: {choices[option.name]}</span> : null}</legend>
          {option.text
            ? <input className="product-option-text" type="text" maxLength={option.text.maxLength} placeholder={option.text.placeholder} value={choices[option.name] || ''} aria-label={option.name} onChange={(event) => setChoices((current) => ({ ...current, [option.name]: event.target.value }))} />
            : option.values.length > 1
            ? <div className="product-option-values">{option.values.map((value) => <button key={value} type="button" className={choices[option.name] === value ? 'selected' : ''} aria-pressed={choices[option.name] === value} onClick={() => setChoices((current) => ({ ...current, [option.name]: value }))}>{value}</button>)}</div>
            : <p>{option.values[0] || option.note}</p>}
          {(option.values.length > 1 || option.text) && option.note && <p>{option.note}</p>}
        </fieldset>)}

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
