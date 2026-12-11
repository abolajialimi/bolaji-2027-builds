// Customer service pages: Shipping & Delivery, Returns & Exchanges, Customer Support
// (contact, returns and feedback form) and Check Order Status.
// The policies are DRAFTS to review before the shop opens (see docs/LAUNCH-REVIEW.md).

import { useEffect, useState, type FormEvent, type MouseEvent } from 'react';
import { FREE_SHIPPING_OVER, money, shippingRates, SHIP_COUNTRIES } from '../../content/shop-pricing';
import { MESSAGE_TOPICS, type MessageTopic, type PublicOrder } from '../../server/types';
import { OrderTracker } from '../account/OrderTracker';
import { api, useSession } from '../serverApi';
import '../account/account.css';

type Nav = { onNavigate: (event: MouseEvent<HTMLAnchorElement>) => void };

function useTitle(title: string) {
  useEffect(() => { document.title = `${title} — SJT`; }, [title]);
}

const Draft = () => <span className="help-draft">DRAFT · REVIEW BEFORE LAUNCH</span>;

export function HelpNav({ onNavigate, current }: Nav & { current: string }) {
  const links = [
    ['/account', 'My Account'], ['/help/contact', 'Customer Support'], ['/help/shipping', 'Shipping & Delivery'],
    ['/help/returns', 'Returns & Exchanges'], ['/help/contact?topic=return', 'Start a Return or Exchange'], ['/order-status', 'Check Order Status'],
  ];
  return <nav className="help-nav" aria-label="Customer service">
    <p className="section-kicker">CUSTOMER SERVICE</p>
    {links.map(([href, label]) => <a key={href} href={href} onClick={onNavigate} aria-current={current === href ? 'page' : undefined}>{label}</a>)}
  </nav>;
}

// ------------------------------------------------------------ Shipping & Delivery

export function ShippingPage({ onNavigate }: Nav) {
  useTitle('Shipping & Delivery');
  const us = shippingRates('US');
  const intl = shippingRates('GB');
  return <section className="help-page">
    <HelpNav onNavigate={onNavigate} current="/help/shipping" />
    <div className="help-body">
      <Draft />
      <h1>Shipping &amp; Delivery</h1>
      <p className="help-lede">Every SJT piece is made to order: printed for you, checked, then shipped. That usually takes about 3 business days before it leaves the print studio.</p>
      <h2>Rates and timing</h2>
      <table className="help-table">
        <thead><tr><th>Where</th><th>Option</th><th>Price</th><th>Arrives in</th></tr></thead>
        <tbody>
          {us.standard && <tr><td>United States</td><td>{us.standard.label}</td><td>{money(us.standard.price)}<br /><small>Free over {money(FREE_SHIPPING_OVER)}</small></td><td>{us.standard.days[0]}–{us.standard.days[1]} business days</td></tr>}
          {us.express && <tr><td>United States</td><td>{us.express.label}</td><td>{money(us.express.price)}</td><td>{us.express.days[0]}–{us.express.days[1]} business days</td></tr>}
          {intl.standard && <tr><td>{SHIP_COUNTRIES.filter((item) => item.code !== 'US').map((item) => item.name).join(', ')}</td><td>{intl.standard.label}</td><td>{money(intl.standard.price)}</td><td>{intl.standard.days[0]}–{intl.standard.days[1]} business days</td></tr>}
        </tbody>
      </table>
      <p className="help-note">Times include making your item. Checkout shows the expected dates for your order.</p>
      <h2>Tracking</h2>
      <p>When your order ships, its tracking number appears in <a href="/account" onClick={onNavigate}>your account</a> and on <a href="/order-status" onClick={onNavigate}>Check Order Status</a>.</p>
      <h2>Outside the United States</h2>
      <p>Your country may charge import tax or customs fees when the parcel arrives. These aren’t included in our prices and are paid to the carrier.</p>
      <h2>Where we ship</h2>
      <p>{SHIP_COUNTRIES.map((item) => item.name).join(', ')}. More countries are coming as we confirm print partners.</p>
      <p>Questions? <a href="/help/contact" onClick={onNavigate}>Contact customer support</a>.</p>
    </div>
  </section>;
}

// ------------------------------------------------------------ Returns & Exchanges

export function ReturnsPage({ onNavigate }: Nav) {
  useTitle('Returns & Exchanges');
  return <section className="help-page">
    <HelpNav onNavigate={onNavigate} current="/help/returns" />
    <div className="help-body">
      <Draft />
      <h1>Returns &amp; Exchanges</h1>
      <p className="help-lede">Each piece is made just for you, so we can’t take returns for a change of mind. If anything arrives damaged, faulty or printed wrong, we’ll put it right for free.</p>
      <h2>Something’s wrong with your order</h2>
      <ul>
        <li>Tell us within <strong>30 days</strong> of delivery.</li>
        <li>Send a photo of the problem and your order number.</li>
        <li>We’ll send a free replacement or give you a full refund, whichever you prefer. You won’t need to send the item back.</li>
      </ul>
      <a className="checkout-button help-button" href="/help/contact?topic=return" onClick={onNavigate}>Start a return or exchange</a>
      <h2>Sizes</h2>
      <p>Clothing is printed to order, so please check the size guide on the product page before ordering. If your item doesn’t fit, contact us and we’ll see what we can do.</p>
      <h2>Food and tea</h2>
      <p>For hygiene reasons, opened food and tea can’t be returned unless it’s faulty.</p>
      <h2>Cancelling an order</h2>
      <p>You can cancel within 2 hours of ordering, before production starts. <a href="/help/contact?topic=order" onClick={onNavigate}>Contact us</a> with your order number.</p>
      <p className="help-note">This doesn’t affect your legal rights where you live.</p>
    </div>
  </section>;
}

// ------------------------------------------------------------ Customer Support (contact, returns, feedback)

export function ContactPage({ onNavigate }: Nav) {
  useTitle('Customer Support');
  const session = useSession();
  const params = new URLSearchParams(window.location.search);
  const startTopic = params.get('topic');
  const [topic, setTopic] = useState<MessageTopic>(startTopic && startTopic in MESSAGE_TOPICS ? startTopic as MessageTopic : 'order');
  const [form, setForm] = useState({ name: '', email: '', orderNumber: params.get('order') || '', message: '' });
  const [rating, setRating] = useState(0);
  const [state, setState] = useState<{ kind: 'idle' | 'sending' | 'sent' } | { kind: 'error'; message: string }>({ kind: 'idle' });
  useEffect(() => {
    if (session.email) setForm((current) => current.email ? current : { ...current, email: session.email! });
  }, [session.email]);

  const set = (field: keyof typeof form) => (event: { target: { value: string } }) => setForm((current) => ({ ...current, [field]: event.target.value }));

  async function send(event: FormEvent) {
    event.preventDefault();
    setState({ kind: 'sending' });
    const result = await api('/api/messages', { body: { topic, ...form, rating: topic === 'feedback' ? rating : undefined } });
    setState(result.ok ? { kind: 'sent' } : { kind: 'error', message: result.error });
  }

  const needsOrder = topic === 'order' || topic === 'return';
  return <section className="help-page">
    <HelpNav onNavigate={onNavigate} current={topic === 'return' ? '/help/contact?topic=return' : '/help/contact'} />
    <div className="help-body">
      <h1>{topic === 'return' ? 'Start a return or exchange' : topic === 'feedback' ? 'Share your feedback' : 'Customer Support'}</h1>
      <p className="help-lede">{topic === 'return'
        ? 'Tell us what went wrong and we’ll put it right. See the returns policy for what’s covered.'
        : 'Questions about an order, a product or SJT? Send us a note and we’ll reply by email, usually within 2 business days.'}</p>

      {state.kind === 'sent'
        ? <div className="help-sent" role="status"><strong>Thanks, we’ve got your message.</strong><p>We’ll reply to {form.email}.{topic === 'return' ? ' If you have a photo of the problem, reply to our email with it attached.' : ''}</p><a href="/blog" onClick={onNavigate}>Back to the blog</a></div>
        : <form className="checkout-form help-form" onSubmit={send}>
          <label className="checkout-field wide"><span>What’s it about?</span>
            <select value={topic} onChange={(event) => setTopic(event.target.value as MessageTopic)}>
              {Object.entries(MESSAGE_TOPICS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          {topic === 'advertising' && <p className="checkout-hint wide">You can also read about <a href="/advertise">advertising with SJT</a>.</p>}
          <label className="checkout-field"><span>Name</span><input value={form.name} onChange={set('name')} autoComplete="name" /></label>
          <label className="checkout-field"><span>Email *</span><input type="email" required value={form.email} onChange={set('email')} autoComplete="email" /></label>
          {needsOrder && <label className="checkout-field wide"><span>Order number{topic === 'return' ? ' *' : ''}</span><input value={form.orderNumber} required={topic === 'return'} onChange={set('orderNumber')} placeholder="SJT-…" /></label>}
          {topic === 'feedback' && <fieldset className="help-rating wide"><legend>How are we doing? (optional)</legend>
            {[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" aria-pressed={rating === value} aria-label={`${value} out of 5`} className={value <= rating ? 'on' : ''} onClick={() => setRating(rating === value ? 0 : value)}>★</button>)}
          </fieldset>}
          <label className="checkout-field wide"><span>{topic === 'return' ? 'What went wrong? *' : 'Message *'}</span><textarea required minLength={5} rows={6} value={form.message} onChange={set('message')} /></label>
          <p className="checkout-hint wide">We use your details only to reply. See our <a href="/privacy">privacy notice</a>.</p>
          {state.kind === 'error' && <p className="checkout-error wide" role="alert">{state.message}</p>}
          <button className="checkout-button wide" type="submit" disabled={state.kind === 'sending'}>{state.kind === 'sending' ? 'Sending…' : 'Send'}</button>
        </form>}

      <h2>Quick answers</h2>
      <dl className="help-faq">
        <dt>Where’s my order?</dt><dd><a href="/order-status" onClick={onNavigate}>Check order status</a> with your order number and email, or sign in to <a href="/account" onClick={onNavigate}>your account</a>.</dd>
        <dt>How long does delivery take?</dt><dd>Items are made to order. See <a href="/help/shipping" onClick={onNavigate}>Shipping &amp; Delivery</a>.</dd>
        <dt>Something arrived damaged.</dt><dd>Sorry about that. <a href="/help/contact?topic=return" onClick={onNavigate}>Start a return</a> and we’ll replace it free.</dd>
      </dl>
    </div>
  </section>;
}

// ------------------------------------------------------------ Check Order Status

export function OrderStatusPage({ onNavigate }: Nav) {
  useTitle('Check Order Status');
  const session = useSession();
  const [number, setNumber] = useState(new URLSearchParams(window.location.search).get('number') || '');
  const [email, setEmail] = useState('');
  const [state, setState] = useState<{ kind: 'idle' | 'loading' } | { kind: 'found'; order: PublicOrder } | { kind: 'error'; message: string }>({ kind: 'idle' });

  async function look(event: FormEvent) {
    event.preventDefault();
    setState({ kind: 'loading' });
    const result = await api<{ order: PublicOrder }>('/api/orders/lookup', { body: { number, email } });
    setState(result.ok ? { kind: 'found', order: result.data.order } : { kind: 'error', message: result.error });
  }

  return <section className="help-page">
    <HelpNav onNavigate={onNavigate} current="/order-status" />
    <div className="help-body">
      <h1>Check Order Status</h1>
      {session.signedIn
        ? <p className="help-lede">You’re signed in. All your orders are in <a href="/account" onClick={onNavigate}>your account</a>.</p>
        : <p className="help-lede">Enter your order number (in your confirmation, starting SJT-) and the email you ordered with. Or <a href="/account" onClick={onNavigate}>sign in</a> to see all your orders.</p>}
      <form className="checkout-form help-form" onSubmit={look}>
        <label className="checkout-field"><span>Order number *</span><input required value={number} onChange={(event) => setNumber(event.target.value)} placeholder="SJT-…" /></label>
        <label className="checkout-field"><span>Email *</span><input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" /></label>
        {state.kind === 'error' && <p className="checkout-error wide" role="alert">{state.message}</p>}
        <button className="checkout-button wide" type="submit" disabled={state.kind === 'loading'}>{state.kind === 'loading' ? 'Looking…' : 'Check status'}</button>
      </form>
      {state.kind === 'found' && <OrderTracker order={state.order}>
        <p className="order-tracker-help">Something not right? <a href={`/help/contact?topic=order&order=${state.order.number}`} onClick={onNavigate}>Contact us about this order</a>.</p>
      </OrderTracker>}
    </div>
  </section>;
}
