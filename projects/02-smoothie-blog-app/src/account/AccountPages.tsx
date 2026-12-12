// The customer's account: sign in with an email link, see orders and their progress,
// buy again, and keep a delivery address for faster checkout.

import { useEffect, useState, type FormEvent, type MouseEvent } from 'react';
import { SHIP_COUNTRIES } from '../../content/shop-pricing';
import { MESSAGE_TOPICS, type Customer, type Delivery, type PublicMessage, type PublicOrder } from '../../server/types';
import { api, refreshSession, signOut, useSession } from '../serverApi';
import { addToBag } from '../shop/bag';
import { productSetting, useProductSettings } from '../shop/settings';
import { HelpNav } from '../help/HelpPages';
import { OrderTracker } from './OrderTracker';
import './account.css';

type Nav = { onNavigate: (event: MouseEvent<HTMLAnchorElement>) => void };

function go(href: string) {
  history.pushState({ scrollY: 0 }, '', href);
  window.dispatchEvent(new PopStateEvent('popstate', { state: { scrollY: 0 } }));
}

// ------------------------------------------------------------ sign in

export function SignIn({ next = '/account', title = 'Sign in to SJT', intro }: { next?: string; title?: string; intro?: string }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<{ kind: 'idle' | 'sending' } | { kind: 'sent'; devLink?: string } | { kind: 'error'; message: string }>({ kind: 'idle' });

  async function send(event: FormEvent) {
    event.preventDefault();
    setState({ kind: 'sending' });
    const result = await api<{ devLink?: string }>('/api/auth/request', { body: { email, next } });
    setState(result.ok ? { kind: 'sent', devLink: result.data.devLink } : { kind: 'error', message: result.error });
  }

  if (state.kind === 'sent') {
    return <div className="account-signin">
      <h1>Check your email</h1>
      <p className="help-lede">We’ve sent a sign-in link to <strong>{email}</strong>. It works once and expires in 15 minutes.</p>
      {state.devLink && <div className="account-dev-link">
        <strong>Local preview: no email service is set up yet.</strong>
        <p>On your Mac, the link shows here instead of being emailed.</p>
        <a className="checkout-button" href={state.devLink}>Open sign-in link</a>
      </div>}
      <button type="button" className="account-text-button" onClick={() => setState({ kind: 'idle' })}>Use a different email</button>
    </div>;
  }

  return <form className="account-signin" onSubmit={send}>
    <h1>{title}</h1>
    <p className="help-lede">{intro || 'Enter your email and we’ll send you a link to sign in. No password needed. If you’ve ordered before, use the same email to see those orders.'}</p>
    <label className="checkout-field"><span>Email</span><input type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
    {state.kind === 'error' && <p className="checkout-error" role="alert">{state.message}</p>}
    <button className="checkout-button" type="submit" disabled={state.kind === 'sending'}>{state.kind === 'sending' ? 'Sending…' : 'Email me a sign-in link'}</button>
    <p className="checkout-hint account-fine-print">We use your email only for your account and orders. See our <a href="/privacy">privacy notice</a>.</p>
  </form>;
}

// The page the emailed link opens. Signing in needs a button press, so email scanners that
// open links in advance can't use the link up.
export function SignInConfirm() {
  const token = new URLSearchParams(window.location.search).get('token') || '';
  const [state, setState] = useState<{ kind: 'idle' | 'working' } | { kind: 'error'; message: string }>({ kind: 'idle' });
  useEffect(() => { document.title = 'Sign in — SJT'; }, []);

  async function confirm() {
    setState({ kind: 'working' });
    const result = await api<{ next: string }>('/api/auth/verify', { body: { token } });
    if (!result.ok) { setState({ kind: 'error', message: result.error }); return; }
    await refreshSession();
    go(result.data.next);
  }

  return <section className="account-page"><div className="account-signin">
    <h1>Sign in to SJT</h1>
    {state.kind === 'error'
      ? <><p className="checkout-error" role="alert">{state.message}</p><a className="checkout-button" href="/account">Get a new link</a></>
      : <><p className="help-lede">Press the button to finish signing in on this device.</p>
        <button className="checkout-button" type="button" onClick={confirm} disabled={state.kind === 'working' || !token}>{state.kind === 'working' ? 'Signing in…' : 'Sign in'}</button></>}
  </div></section>;
}

// ------------------------------------------------------------ account

type AccountData = { email: string; isAdmin: boolean; customer: Customer; orders: PublicOrder[]; messages?: PublicMessage[] };

export function AccountPage({ onNavigate }: Nav) {
  const session = useSession();
  const settings = useProductSettings();
  const [data, setData] = useState<AccountData | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'orders' | 'messages' | 'profile'>(() => new URLSearchParams(window.location.search).get('tab') === 'messages' ? 'messages' : 'orders');
  useEffect(() => { document.title = 'My Account — SJT'; }, []);

  useEffect(() => {
    if (!session.signedIn) { setData(null); return; }
    api<AccountData>('/api/account').then((result) => {
      if (result.ok) setData(result.data); else setError(result.error);
    });
  }, [session.signedIn]);

  if (session.loading) return <section className="account-page"><p className="help-lede">Loading…</p></section>;
  if (!session.signedIn) {
    return <section className="help-page">
      <HelpNav onNavigate={onNavigate} current="/account" />
      <div className="help-body"><SignIn /></div>
    </section>;
  }

  function buyAgain(order: PublicOrder) {
    let added = 0;
    for (const line of order.lines) {
      if (productSetting(line.productId, settings).status !== 'available') continue;
      addToBag({ productId: line.productId, choices: line.choices, quantity: line.quantity, spec: line.spec as never, thumb: line.thumb, designNote: line.designNote, usesOwnImages: line.usesOwnImages, gift: line.gift });
      added += 1;
    }
    if (added) go('/shop/bag');
    else setError('Those items aren’t available right now.');
  }

  const name = data?.customer.name?.split(' ')[0];
  return <section className="help-page">
    <HelpNav onNavigate={onNavigate} current="/account" />
    <div className="help-body">
      <div className="account-head">
        <div><p className="section-kicker">MY ACCOUNT</p><h1>{name ? `Hi, ${name}.` : 'Your account'}</h1><p className="help-lede">Signed in as {session.email}</p></div>
        <div className="account-head-actions">
          {session.isAdmin && <a className="account-admin-link" href="/admin" onClick={onNavigate}>Admin</a>}
          <button type="button" className="account-text-button" onClick={() => void signOut()}>Sign out</button>
        </div>
      </div>
      <div className="account-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'orders'} onClick={() => setTab('orders')}>Orders{data ? ` (${data.orders.length})` : ''}</button>
        <button role="tab" aria-selected={tab === 'messages'} onClick={() => setTab('messages')}>Messages{data?.messages?.some((message) => message.replies?.length) ? ` (${data.messages.filter((message) => message.replies?.length).length} replied)` : ''}</button>
        <button role="tab" aria-selected={tab === 'profile'} onClick={() => setTab('profile')}>Profile &amp; address</button>
      </div>
      {error && <p className="checkout-error" role="alert">{error}</p>}
      {!data && !error && <p className="help-lede">Loading your orders…</p>}
      {data && tab === 'orders' && (data.orders.length
        ? data.orders.map((order) => <OrderTracker key={order.number} order={order}>
          <div className="order-tracker-actions">
            <button type="button" onClick={() => buyAgain(order)}>Buy again</button>
            <a href={`/help/contact?topic=order&order=${order.number}`} onClick={onNavigate}>Get help with this order</a>
            {order.status === 'delivered' && <a href={`/help/contact?topic=return&order=${order.number}`} onClick={onNavigate}>Report a problem</a>}
          </div>
        </OrderTracker>)
        : <div className="account-empty"><p>No orders yet.</p><a className="checkout-button" href="/shop" onClick={onNavigate}>Visit the shop</a></div>)}
      {data && tab === 'messages' && (data.messages?.length
        ? <ul className="account-messages">{data.messages.map((message) => <li key={message.id}>
          <div className="account-message-head"><strong>{MESSAGE_TOPICS[message.topic]}{message.orderNumber ? ` · ${message.orderNumber}` : ''}</strong><span>{new Date(message.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span></div>
          <p className="account-message-text">{message.message}</p>
          {message.replies?.map((reply) => <div key={reply.at} className="account-reply"><span>SJT replied · {new Date(reply.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span><p>{reply.text}</p></div>)}
          {!message.replies?.length && <p className="account-message-waiting">{message.status === 'closed' ? 'Closed.' : 'We’ve got your message and will reply by email.'}</p>}
        </li>)}</ul>
        : <div className="account-empty"><p>No messages yet.</p><a className="checkout-button" href="/help/contact" onClick={onNavigate}>Contact SJT</a></div>)}
      {data && tab === 'profile' && <ProfileForm customer={data.customer} onSaved={(customer) => setData({ ...data, customer })} />}
    </div>
  </section>;
}

function ProfileForm({ customer, onSaved }: { customer: Customer; onSaved: (customer: Customer) => void }) {
  const [name, setName] = useState(customer.name || '');
  const [address, setAddress] = useState<Partial<Delivery>>({ country: 'US', ...customer.address });
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | string>('idle');
  const country = SHIP_COUNTRIES.find((item) => item.code === address.country) || SHIP_COUNTRIES[0];
  const set = (field: keyof Delivery) => (event: { target: { value: string } }) => { setAddress((current) => ({ ...current, [field]: event.target.value })); setState('idle'); };
  const field = (key: keyof Delivery, label: string, autoComplete: string, wide = false) =>
    <label className={`checkout-field ${wide ? 'wide' : ''}`}><span>{label}</span><input value={address[key] || ''} onChange={set(key)} autoComplete={autoComplete} /></label>;

  async function save(event: FormEvent) {
    event.preventDefault();
    setState('saving');
    const result = await api<{ customer: Customer }>('/api/account/profile', { method: 'PUT', body: { name, address } });
    if (result.ok) { onSaved(result.data.customer); setState('saved'); } else setState(result.error);
  }

  return <form className="checkout-form" onSubmit={save}>
    <label className="checkout-field wide"><span>Name</span><input value={name} onChange={(event) => { setName(event.target.value); setState('idle'); }} autoComplete="name" /></label>
    <p className="checkout-hint wide">Saved delivery address. Checkout fills it in for you.</p>
    {field('firstName', 'First name', 'given-name')}
    {field('lastName', 'Last name', 'family-name')}
    <label className="checkout-field wide"><span>Country</span><select value={address.country} onChange={set('country')}>{SHIP_COUNTRIES.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}</select></label>
    {field('line1', 'Address', 'address-line1', true)}
    {field('line2', 'Apartment, suite, etc.', 'address-line2', true)}
    {field('city', 'Town or city', 'address-level2')}
    {field('region', country.region.replace(' (optional)', ''), 'address-level1')}
    {field('postcode', country.postcode.replace(' (optional)', ''), 'postal-code')}
    {field('phone', 'Phone', 'tel')}
    {state !== 'idle' && state !== 'saving' && state !== 'saved' && <p className="checkout-error wide" role="alert">{state}</p>}
    <button className="checkout-button wide" type="submit" disabled={state === 'saving'}>{state === 'saving' ? 'Saving…' : state === 'saved' ? 'Saved ✓' : 'Save'}</button>
  </form>;
}
