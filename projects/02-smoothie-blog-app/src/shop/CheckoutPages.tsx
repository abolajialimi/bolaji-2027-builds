// Bag, checkout and order confirmation for the SJT shop (shop preview only).
// Laid out like a big sportswear store's checkout: bag → delivery → shipping → payment →
// confirmation, with the order summary alongside. Card details are collected by Stripe's
// own fields and go straight to Stripe; SJT never sees them.

import { useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from 'react';
import { loadStripe, type Stripe, type StripeElements } from '@stripe/stripe-js';
import { products } from '../../content/shop-catalog';
import {
  arrivalText, FREE_SHIPPING_OVER, MAX_QUANTITY, money, priceOrder, shippingRates, SHIP_COUNTRIES,
  type PricedOrder, type ShippingMethod,
} from '../../content/shop-pricing';
import type { Delivery, PaymentResponse } from '../../server/checkout';
import type { Customer } from '../../server/types';
import { api, useSession } from '../serverApi';
import {
  bagCount, clearBag, newOrderNumber, removeFromBag, saveOrder, savedOrders, updateBagItem, useBag,
  type BagItem, type PlacedOrder,
} from './bag';
import { bagLinePrice, bagLineProblem, useProductSettings } from './settings';
import { GiftSummary, giftThumb } from './giftSummary';
import './checkout.css';

type Nav = { onNavigate: (event: MouseEvent<HTMLAnchorElement>) => void };

const PUBLISHABLE_KEY = (import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY as string | undefined)?.trim() || '';
let stripePromise: Promise<Stripe | null> | null = null;
const getStripe = () => (stripePromise ??= loadStripe(PUBLISHABLE_KEY));

function go(href: string) {
  history.pushState({ scrollY: 0 }, '', href);
  window.dispatchEvent(new PopStateEvent('popstate', { state: { scrollY: 0 } }));
}

const productFor = (item: { productId: string }) => products.find((product) => product.id === item.productId);

function Thumb({ item }: { item: BagItem }) {
  const product = productFor(item);
  if (item.thumb) return <img className="bag-thumb" src={item.thumb} alt="" />;
  if (item.gift) return <img className="bag-thumb" src={giftThumb(item.gift)} alt="" />;
  if (product?.image) return <img className="bag-thumb" src={product.image} alt="" />;
  return <span className="bag-thumb bag-thumb-blank" aria-hidden="true" />;
}

const choiceLines = (choices: Record<string, string>) => Object.entries(choices).map(([name, value]) => <span key={name}>{name}: {value}</span>);

function TestBanner() {
  return <p className="checkout-test-banner"><strong>TEST CHECKOUT</strong> · Shop preview only. Prices are test prices and no real money is taken.</p>;
}

// ------------------------------------------------------------------ Bag

export function BagPage({ onNavigate }: Nav) {
  const items = useBag();
  const settings = useProductSettings();
  const unavailable = items.filter((item) => bagLineProblem(item, settings, items));
  useEffect(() => { document.title = 'Bag — SJT Shop'; }, []);
  const subtotal = items.reduce((sum, item) => sum + bagLinePrice(item, settings), 0);
  const shipping = subtotal >= FREE_SHIPPING_OVER ? 0 : shippingRates('US').standard!.price;

  if (!items.length) {
    return <section className="bag-page">
      <TestBanner />
      <h1>Bag</h1>
      <p className="bag-empty">There are no items in your bag.</p>
      <a className="checkout-button" href="/shop" onClick={onNavigate}>Shop the collection</a>
    </section>;
  }

  return <section className="bag-page">
    <TestBanner />
    <div className="checkout-layout">
      <div>
        <h1>Bag</h1>
        {subtotal < FREE_SHIPPING_OVER
          ? <p className="bag-free-note">Add <strong>{money(FREE_SHIPPING_OVER - subtotal)}</strong> more for free standard shipping in the US.</p>
          : <p className="bag-free-note">You’ve got <strong>free standard shipping</strong> in the US.</p>}
        <ul className="bag-lines">
          {items.map((item) => {
            const product = productFor(item);
            const problem = bagLineProblem(item, settings, items);
            return <li key={item.lineId} className="bag-line">
              <a href={`/shop/${item.productId}`} onClick={onNavigate} tabIndex={-1} aria-hidden="true"><Thumb item={item} /></a>
              <div className="bag-line-info">
                <div className="bag-line-top"><a className="bag-line-name" href={`/shop/${item.productId}`} onClick={onNavigate}>{product?.name}</a><strong>{money(bagLinePrice(item, settings))}</strong></div>
                <span className="bag-line-category">{product?.category}</span>
                {choiceLines(item.choices)}
                {item.designNote && <span className="bag-line-design">Design: {item.designNote}</span>}
                {item.gift && <GiftSummary gift={item.gift} />}
                {problem && <span className="bag-line-warning">{problem}</span>}
                {item.usesOwnImages && (item.printFileId
                  ? <span className="bag-line-design">Your image is saved with this design for printing.</span>
                  : <span className="bag-line-warning">Uses your own image, but the design file didn’t save. Open Edit design and press Update Bag to try again, or we’ll email you for it after you order.</span>)}
                <div className="bag-line-actions">
                  <label>Quantity <select value={item.quantity} onChange={(event) => updateBagItem(item.lineId, { quantity: Number(event.target.value) })}>{Array.from({ length: MAX_QUANTITY }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}</option>)}</select></label>
                  {item.spec && <a href={`/shop/${item.productId}?edit=${item.lineId}`} onClick={onNavigate}>Edit design</a>}
                  {item.gift && <a href={`/shop/${item.productId}?edit=${item.lineId}`} onClick={onNavigate}>Edit gift set</a>}
                  <button type="button" onClick={() => removeFromBag(item.lineId)}>Remove</button>
                </div>
              </div>
            </li>;
          })}
        </ul>
      </div>
      <aside className="order-summary" aria-labelledby="bag-summary">
        <h2 id="bag-summary">Summary</h2>
        <dl>
          <div><dt>Subtotal</dt><dd>{money(subtotal)}</dd></div>
          <div><dt>Estimated shipping</dt><dd>{shipping ? money(shipping) : 'Free'}</dd></div>
          <div><dt>Estimated tax</dt><dd>—</dd></div>
          <div className="order-total"><dt>Total</dt><dd>{money(subtotal + shipping)}</dd></div>
        </dl>
        <p className="summary-note">Shipping shown for US standard. Other countries and express at checkout.</p>
        {unavailable.length
          ? <button className="checkout-button" type="button" disabled>Remove unavailable items to check out</button>
          : <a className="checkout-button" href="/shop/checkout" onClick={onNavigate}>Checkout</a>}
        <a className="checkout-link" href="/shop" onClick={onNavigate}>Continue shopping</a>
      </aside>
    </div>
  </section>;
}

// ------------------------------------------------------------------ Checkout

type Step = 'delivery' | 'shipping' | 'payment';
const emptyDelivery: Delivery = { email: '', phone: '', firstName: '', lastName: '', country: 'US', line1: '', line2: '', city: '', region: '', postcode: '' };
type PaymentState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready'; order: PricedOrder; testMode: boolean }
  | { kind: 'practice' }
  | { kind: 'error'; message: string };

function checkDelivery(d: Delivery) {
  const errors: Partial<Record<keyof Delivery, string>> = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) errors.email = 'Enter a valid email address.';
  if (!d.firstName.trim()) errors.firstName = 'Enter your first name.';
  if (!d.lastName.trim()) errors.lastName = 'Enter your last name.';
  if (!d.line1.trim()) errors.line1 = 'Enter your address.';
  if (!d.city.trim()) errors.city = 'Enter your town or city.';
  if (['US', 'CA', 'NG', 'GH'].includes(d.country) && !d.region?.trim()) errors.region = 'Required.';
  if (['US', 'CA', 'GB'].includes(d.country) && !d.postcode?.trim()) errors.postcode = 'Required.';
  return errors;
}

export function CheckoutPage({ onNavigate }: Nav) {
  const items = useBag();
  const settings = useProductSettings();
  const session = useSession();
  useEffect(() => { document.title = 'Checkout — SJT Shop'; }, []);
  const [orderNumber] = useState(newOrderNumber);
  const [step, setStep] = useState<Step>('delivery');
  const [delivery, setDelivery] = useState<Delivery>(emptyDelivery);
  const [errors, setErrors] = useState<Partial<Record<keyof Delivery, string>>>({});
  const [method, setMethod] = useState<ShippingMethod>('standard');
  const [payment, setPayment] = useState<PaymentState>({ kind: 'idle' });
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState('');
  const paymentBox = useRef<HTMLDivElement>(null);
  const stripeRef = useRef<{ stripe: Stripe; elements: StripeElements } | null>(null);

  // Signed in: start from the saved address.
  const prefilled = useRef(false);
  useEffect(() => {
    if (!session.signedIn || prefilled.current) return;
    prefilled.current = true;
    api<{ customer: Customer }>('/api/account').then((result) => {
      if (!result.ok) return;
      const saved = result.data.customer.address || {};
      setDelivery((current) => {
        const merged = { ...current, email: current.email || session.email || '' };
        for (const [key, value] of Object.entries(saved)) if (value && !(current as Record<string, string | undefined>)[key]) (merged as Record<string, string>)[key] = value;
        if (!saved.country) merged.country = current.country;
        return merged;
      });
    });
  }, [session.signedIn, session.email]);

  const country = SHIP_COUNTRIES.find((item) => item.code === delivery.country) || SHIP_COUNTRIES[0];
  const rates = shippingRates(delivery.country);
  const priced = useMemo(() => {
    try { return priceOrder(items.map(({ productId, choices, quantity }) => ({ productId, choices, quantity })), delivery.country, rates[method] ? method : 'standard', settings); }
    catch { return null; }
  }, [items, delivery.country, method, rates, settings]);
  const linesForServer = () => items.map(({ productId, choices, quantity, designNote, spec, thumb, usesOwnImages, printFileId, gift }) => ({ productId, choices, quantity, note: designNote, spec, thumb, usesOwnImages, printFileId, gift }));

  // Ask the server piece for a payment once delivery and shipping are settled.
  useEffect(() => {
    if (step !== 'payment') return;
    let cancelled = false;
    setPayment({ kind: 'loading' });
    setPlaceError('');
    (async () => {
      try {
        const response = await fetch('/api/checkout/payment-intent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderNumber, delivery, method, lines: linesForServer() }),
        });
        const body = await response.json().catch(() => ({})) as Partial<PaymentResponse> & { error?: string; code?: string };
        if (cancelled) return;
        if (body.code === 'not-configured' || response.status === 404) { setPayment({ kind: 'practice' }); return; }
        if (!response.ok || !body.clientSecret || !body.order) { setPayment({ kind: 'error', message: body.error || 'Payment couldn’t be set up. Please try again.' }); return; }
        if (!PUBLISHABLE_KEY) { setPayment({ kind: 'error', message: 'The Stripe publishable key (VITE_STRIPE_PUBLISHABLE_KEY) isn’t set, so the card form can’t load.' }); return; }
        const stripe = await getStripe();
        if (cancelled) return;
        if (!stripe) { setPayment({ kind: 'error', message: 'Stripe couldn’t load. Check your connection and try again.' }); return; }
        const elements = stripe.elements({
          clientSecret: body.clientSecret,
          appearance: { theme: 'stripe', variables: { colorPrimary: '#526b49', colorText: '#26332a', fontFamily: '"DM Sans", system-ui, sans-serif', borderRadius: '8px' } },
        });
        stripeRef.current = { stripe, elements };
        setPayment({ kind: 'ready', order: body.order, testMode: Boolean(body.testMode) });
      } catch {
        if (!cancelled) setPayment({ kind: 'error', message: 'Payment couldn’t be set up. Check your connection and try again.' });
      }
    })();
    return () => { cancelled = true; };
  // Only when the payment step opens: editing delivery or shipping closes it again.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  useEffect(() => {
    if (payment.kind !== 'ready' || !paymentBox.current || !stripeRef.current) return;
    const element = stripeRef.current.elements.create('payment', { layout: 'tabs', fields: { billingDetails: { email: 'never' } } });
    element.mount(paymentBox.current);
    return () => element.destroy();
  }, [payment.kind]);

  if (!items.length) {
    return <section className="checkout-page">
      <TestBanner />
      <h1>Checkout</h1>
      <p className="bag-empty">Your bag is empty.</p>
      <a className="checkout-button" href="/shop" onClick={onNavigate}>Shop the collection</a>
    </section>;
  }

  const set = (field: keyof Delivery) => (event: { target: { value: string } }) => {
    setDelivery((current) => ({ ...current, [field]: event.target.value }));
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };
  const field = (name: keyof Delivery, label: string, props: { type?: string; autoComplete?: string; optional?: boolean; wide?: boolean } = {}) =>
    <label className={`checkout-field ${props.wide ? 'wide' : ''} ${errors[name] ? 'has-error' : ''}`}>
      <span>{label}{props.optional ? '' : ' *'}</span>
      <input type={props.type || 'text'} autoComplete={props.autoComplete} value={delivery[name] || ''} onChange={set(name)} aria-invalid={Boolean(errors[name])} />
      {errors[name] && <em>{errors[name]}</em>}
    </label>;

  function saveDelivery(event: FormEvent) {
    event.preventDefault();
    const found = checkDelivery(delivery);
    setErrors(found);
    if (Object.keys(found).length) return;
    if (!shippingRates(delivery.country)[method]) setMethod('standard');
    setStep('shipping');
  }

  function snapshot(status: PlacedOrder['status'], order: PricedOrder): PlacedOrder {
    const rate = shippingRates(order.country)[order.method]!;
    return {
      number: orderNumber, placedAt: new Date().toISOString(), status, email: delivery.email.trim(),
      name: `${delivery.firstName.trim()} ${delivery.lastName.trim()}`,
      address: [delivery.line1, delivery.line2, [delivery.city, delivery.region, delivery.postcode].filter((part) => part?.trim()).join(', '), country.name].filter((part): part is string => Boolean(part?.trim())),
      shippingLabel: rate.label, arrival: arrivalText(rate.days),
      lines: order.lines.map((line, index) => ({ name: line.name, choices: line.choices, quantity: line.quantity, lineTotal: line.lineTotal, thumb: items[index]?.thumb, image: productFor(line)?.image, gift: line.gift })),
      subtotal: order.subtotal, shipping: order.shipping, total: order.total,
    };
  }

  async function placeOrder() {
    setPlaceError('');
    if (payment.kind === 'practice') {
      if (!priced) return;
      setPlacing(true);
      const result = await api('/api/checkout/practice', { body: { orderNumber, delivery, method, lines: linesForServer() } });
      setPlacing(false);
      // Without the server (a static preview), the practice order is kept on this device only.
      if (!result.ok && result.status !== 404 && result.status !== 0) { setPlaceError(result.error); return; }
      saveOrder(snapshot('practice', priced));
      clearBag();
      go(`/shop/order?number=${orderNumber}`);
      return;
    }
    if (payment.kind !== 'ready' || !stripeRef.current) return;
    setPlacing(true);
    const { stripe, elements } = stripeRef.current;
    saveOrder(snapshot('processing', payment.order));
    const result = await stripe.confirmPayment({
      elements,
      redirect: 'if_required',
      confirmParams: {
        return_url: `${window.location.origin}/shop/order?number=${orderNumber}`,
        payment_method_data: { billing_details: { email: delivery.email.trim() } },
      },
    });
    setPlacing(false);
    if (result.error) { setPlaceError(result.error.message || 'Your payment didn’t go through. Please check the details and try again.'); return; }
    const status = result.paymentIntent?.status;
    if (status === 'succeeded') await api('/api/checkout/confirm', { body: { orderNumber } });
    saveOrder(snapshot(status === 'succeeded' ? 'paid' : 'processing', payment.order));
    clearBag();
    go(`/shop/order?number=${orderNumber}`);
  }

  const order = payment.kind === 'ready' ? payment.order : priced;
  const stepHead = (key: Step, number: number, title: string, summary?: ReactNode) => {
    const order = ['delivery', 'shipping', 'payment'];
    const done = order.indexOf(step) > order.indexOf(key);
    return <div className={`checkout-step-head ${step === key ? 'current' : ''}`}>
      <h2><span>{number}</span>{title}</h2>
      {done && <button type="button" onClick={() => { setPayment({ kind: 'idle' }); setStep(key); }}>Edit</button>}
      {done && summary && <div className="checkout-step-summary">{summary}</div>}
    </div>;
  };

  return <section className="checkout-page">
    <TestBanner />
    <div className="checkout-layout">
      <div className="checkout-steps">
        <h1>Checkout</h1>
        <p className="checkout-guest">Checking out as a guest. No account needed.</p>

        <section className="checkout-step" aria-labelledby="step-delivery">
          {stepHead('delivery', 1, 'Delivery', <>{delivery.firstName} {delivery.lastName}<br />{delivery.line1}{delivery.line2 ? `, ${delivery.line2}` : ''}<br />{[delivery.city, delivery.region, delivery.postcode].filter(Boolean).join(', ')} · {country.name}<br />{delivery.email}</>)}
          {step === 'delivery' && <form className="checkout-form" onSubmit={saveDelivery} noValidate>
            {field('email', 'Email', { type: 'email', autoComplete: 'email', wide: true })}
            <p className="checkout-hint wide">For your order updates. We won’t add you to any mailing list.</p>
            {field('firstName', 'First name', { autoComplete: 'given-name' })}
            {field('lastName', 'Last name', { autoComplete: 'family-name' })}
            <label className="checkout-field wide"><span>Country *</span><select value={delivery.country} onChange={set('country')} autoComplete="country">{SHIP_COUNTRIES.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}</select></label>
            {field('line1', 'Address', { autoComplete: 'address-line1', wide: true })}
            {field('line2', 'Apartment, suite, etc.', { autoComplete: 'address-line2', optional: true, wide: true })}
            {field('city', 'Town or city', { autoComplete: 'address-level2' })}
            {field('region', country.region.replace(' (optional)', ''), { autoComplete: 'address-level1', optional: country.region.includes('optional') })}
            {field('postcode', country.postcode.replace(' (optional)', ''), { autoComplete: 'postal-code', optional: country.postcode.includes('optional') })}
            {field('phone', 'Phone', { type: 'tel', autoComplete: 'tel', optional: true })}
            <button className="checkout-button wide" type="submit">Save &amp; Continue</button>
          </form>}
        </section>

        <section className="checkout-step" aria-labelledby="step-shipping">
          {stepHead('shipping', 2, 'Shipping', <>{rates[method]?.label} · {order?.shipping ? money(order.shipping) : 'Free'}<br />{rates[method] && arrivalText(rates[method]!.days)}</>)}
          {step === 'shipping' && <div className="checkout-form">
            <fieldset className="shipping-options wide">
              <legend>Made to order: each item is printed for you, then shipped.</legend>
              {(Object.entries(rates) as [ShippingMethod, NonNullable<(typeof rates)[ShippingMethod]>][]).map(([key, rate]) => {
                const free = key === 'standard' && delivery.country === 'US' && (priced?.subtotal || 0) >= FREE_SHIPPING_OVER;
                return <label key={key} className={method === key ? 'selected' : ''}>
                  <input type="radio" name="shipping" checked={method === key} onChange={() => setMethod(key)} />
                  <span><strong>{rate.label}</strong>{arrivalText(rate.days)}</span>
                  <b>{free ? 'Free' : money(rate.price)}</b>
                </label>;
              })}
            </fieldset>
            <button className="checkout-button wide" type="button" onClick={() => setStep('payment')}>Continue to Payment</button>
          </div>}
        </section>

        <section className="checkout-step" aria-labelledby="step-payment">
          {stepHead('payment', 3, 'Payment')}
          {step === 'payment' && <div className="checkout-payment">
            {payment.kind === 'loading' && <p className="checkout-hint">Setting up a secure payment…</p>}
            {payment.kind === 'error' && <p className="checkout-error" role="alert">{payment.message}</p>}
            {payment.kind === 'practice' && <div className="checkout-practice">
              <strong>Payments aren’t connected yet.</strong>
              <p>Add your Stripe test keys to try real card payments (see <code>docs/CHECKOUT.md</code>). Until then you can place a practice order to see the confirmation page. Nothing is charged.</p>
            </div>}
            {payment.kind === 'ready' && <>
              {payment.testMode && <p className="checkout-hint">Stripe test mode. Use card <strong>4242 4242 4242 4242</strong>, any future date and any 3-digit security code.</p>}
              <div ref={paymentBox} className="stripe-payment" />
              <p className="checkout-hint">Card details go straight to Stripe. SJT never sees or stores them.</p>
            </>}
            {(payment.kind === 'ready' || payment.kind === 'practice') && <>
              <p className="checkout-terms">Items are made to order. How we use your details: <a href="/privacy">privacy notice</a>.</p>
              {placeError && <p className="checkout-error" role="alert">{placeError}</p>}
              <button className="checkout-button" type="button" disabled={placing} onClick={placeOrder}>
                {placing ? 'Placing order…' : payment.kind === 'practice' ? 'Place practice order' : `Place Order · ${money(payment.order.total)}`}
              </button>
            </>}
          </div>}
        </section>
      </div>

      <aside className="order-summary" aria-labelledby="checkout-summary">
        <h2 id="checkout-summary">Order Summary</h2>
        <dl>
          <div><dt>Subtotal</dt><dd>{order ? money(order.subtotal) : '—'}</dd></div>
          <div><dt>{step === 'delivery' ? 'Estimated shipping' : 'Shipping'}</dt><dd>{order ? (order.shipping ? money(order.shipping) : 'Free') : '—'}</dd></div>
          <div><dt>Tax</dt><dd>—</dd></div>
          <div className="order-total"><dt>Total</dt><dd>{order ? money(order.total) : '—'}</dd></div>
        </dl>
        <p className="summary-note">Sales tax isn’t added in test mode.</p>
        <h3>In your bag · {bagCount(items)}</h3>
        <ul className="summary-lines">{items.map((item) => <li key={item.lineId}><Thumb item={item} /><div><strong>{productFor(item)?.name}</strong>{choiceLines(item.choices)}<span>Qty {item.quantity} · {money(bagLinePrice(item, settings))}</span></div></li>)}</ul>
        <a className="checkout-link" href="/shop/bag" onClick={onNavigate}>Edit bag</a>
      </aside>
    </div>
  </section>;
}

// ------------------------------------------------------------------ Order confirmation

export function OrderPage({ onNavigate }: Nav) {
  const session = useSession();
  const params = new URLSearchParams(window.location.search);
  const number = params.get('number') || '';
  const [order, setOrder] = useState<PlacedOrder | undefined>(() => savedOrders().find((item) => item.number === number));
  useEffect(() => { document.title = 'Order confirmation — SJT Shop'; }, []);

  // Back from a bank or wallet page: Stripe adds the payment's details to the address.
  useEffect(() => {
    const secret = params.get('payment_intent_client_secret');
    if (!secret || !order || !PUBLISHABLE_KEY) return;
    getStripe().then(async (stripe) => {
      if (!stripe) return;
      const { paymentIntent } = await stripe.retrievePaymentIntent(secret);
      const status = paymentIntent?.status === 'succeeded' ? 'paid' : paymentIntent?.status === 'processing' ? 'processing' : 'failed';
      if (status === 'paid') await api('/api/checkout/confirm', { body: { orderNumber: number } });
      const updated = { ...order, status } as PlacedOrder;
      saveOrder(updated);
      setOrder(updated);
      if (status !== 'failed') clearBag();
      history.replaceState(history.state, '', `/shop/order?number=${number}`);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!order) {
    return <section className="order-page">
      <TestBanner />
      <h1>We couldn’t find that order.</h1>
      <p>Order details are kept on the device the order was placed from.</p>
      <a className="checkout-button" href="/shop" onClick={onNavigate}>Back to the shop</a>
    </section>;
  }

  const first = order.name.split(' ')[0];
  const heading = order.status === 'failed' ? 'Your payment didn’t go through.' : order.status === 'practice' ? 'Practice order placed.' : `Thank you, ${first}.`;
  const message = {
    paid: `Your payment went through. In test mode no email is sent; once the shop is live, a receipt goes to ${order.email}.`,
    processing: 'Your payment is being processed. We’ll confirm once it’s complete.',
    practice: 'Nothing was charged and nothing will be made. This shows what customers will see once payments are connected.',
    failed: 'Nothing was charged. Your bag is still saved, so you can try again.',
  }[order.status];

  return <section className="order-page">
    <TestBanner />
    <p className="section-kicker">ORDER {order.number}</p>
    <h1>{heading}</h1>
    <p className="order-message">{message}</p>
    <div className="order-grid">
      <div>
        <h2>Delivery</h2>
        <p>{order.name}<br />{order.address.map((line) => <span key={line}>{line}<br /></span>)}</p>
        <h2>Shipping</h2>
        <p>{order.shippingLabel}<br />{order.arrival}</p>
      </div>
      <div>
        <h2>Items</h2>
        <ul className="summary-lines">{order.lines.map((line, index) => <li key={index}>{line.thumb || line.image ? <img className="bag-thumb" src={line.thumb || line.image} alt="" /> : <span className="bag-thumb bag-thumb-blank" />}<div><strong>{line.name}</strong>{choiceLines(line.choices)}{line.gift && <GiftSummary gift={line.gift} />}<span>Qty {line.quantity} · {money(line.lineTotal)}</span></div></li>)}</ul>
        <dl>
          <div><dt>Subtotal</dt><dd>{money(order.subtotal)}</dd></div>
          <div><dt>Shipping</dt><dd>{order.shipping ? money(order.shipping) : 'Free'}</dd></div>
          <div className="order-total"><dt>Total</dt><dd>{money(order.total)}</dd></div>
        </dl>
      </div>
    </div>
    {order.status === 'failed'
      ? <a className="checkout-button" href="/shop/checkout" onClick={onNavigate}>Try again</a>
      : <>
        <a className="checkout-button" href={session.signedIn ? '/account' : '/order-status'} onClick={onNavigate}>{session.signedIn ? 'See it in your account' : 'Track this order'}</a>
        {!session.signedIn && <p className="summary-note">Track it any time with your order number and email, or <a href="/account" onClick={onNavigate}>sign in</a> with {order.email} to see all your orders.</p>}
        <a className="checkout-link" href="/shop" onClick={onNavigate}>Continue shopping</a>
      </>}
  </section>;
}
