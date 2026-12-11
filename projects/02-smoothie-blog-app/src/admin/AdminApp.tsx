// SJT admin: run the shop and the site from one place. Signed-in admins only (emails listed
// in SJT_ADMIN_EMAILS); the server checks this on every request, not just this page.

import { useCallback, useEffect, useMemo, useState, type MouseEvent, type ReactNode } from 'react';
import recipes from 'virtual:sjt-recipes';
import { recipePath } from '../../content/recipe-schema';
import { money, type ProductStatus } from '../../content/shop-pricing';
import {
  MESSAGE_TOPICS, ORDER_STATUS_LABELS,
  type Customer, type Message, type MessageTopic, type Order, type OrderStatus, type TrafficDay,
} from '../../server/types';
import { OrderTracker } from '../account/OrderTracker';
import { SignIn } from '../account/AccountPages';
import { api, signOut, useSession } from '../serverApi';
import { refreshProductSettings } from '../shop/settings';
import { newsletter, site, socialProfiles } from '../siteConfig';
import './admin.css';

type Nav = { onNavigate: (event: MouseEvent<HTMLAnchorElement>) => void };

const SECTIONS = [
  ['overview', 'Overview'], ['orders', 'Orders'], ['customers', 'Customers'], ['products', 'Products'],
  ['inbox', 'Inbox'], ['feedback', 'Feedback'], ['traffic', 'Traffic'], ['blog', 'Blog'], ['social', 'Social & email'], ['health', 'System health'],
] as const;
type Section = (typeof SECTIONS)[number][0];

const dateTime = (iso: string) => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const date = (iso?: string) => iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';

function useAdminData<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    api<T>(path).then((result) => { if (result.ok) { setData(result.data); setError(''); } else setError(result.error); });
  }, [path]);
  useEffect(load, [load]);
  return { data, error, reload: load, setData };
}

const Loading = ({ error }: { error?: string }) => error ? <p className="checkout-error" role="alert">{error}</p> : <p className="admin-muted">Loading…</p>;

export function AdminApp({ onNavigate }: Nav) {
  const session = useSession();
  const [section, setSection] = useState<Section>(() => {
    const wanted = new URLSearchParams(window.location.search).get('section');
    return (SECTIONS.find(([key]) => key === wanted)?.[0] || 'overview') as Section;
  });
  useEffect(() => { document.title = 'Admin — SJT'; }, []);

  function open(next: Section) {
    setSection(next);
    history.replaceState(history.state, '', next === 'overview' ? '/admin' : `/admin?section=${next}`);
    window.scrollTo(0, 0);
  }

  if (session.loading) return <section className="admin-gate"><p className="admin-muted">Loading…</p></section>;
  if (!session.signedIn) return <section className="admin-gate"><SignIn next="/admin" title="Admin sign-in" intro="Sign in with an admin email to manage SJT." /></section>;
  if (!session.isAdmin) {
    return <section className="admin-gate">
      <h1>Admins only</h1>
      <p className="help-lede">{session.email} isn’t an admin. Admin emails are set in <code>SJT_ADMIN_EMAILS</code> on the server.</p>
      <button type="button" className="account-text-button" onClick={() => void signOut()}>Sign out</button>
    </section>;
  }

  return <section className="admin">
    <aside className="admin-side">
      <p className="section-kicker">SJT ADMIN</p>
      <nav aria-label="Admin sections">
        {SECTIONS.map(([key, label]) => <button key={key} type="button" aria-current={section === key ? 'page' : undefined} onClick={() => open(key)}>{label}</button>)}
      </nav>
      <div className="admin-side-foot">
        <span>{session.email}</span>
        <a href="/account" onClick={onNavigate}>My account</a>
        <button type="button" className="account-text-button" onClick={() => void signOut()}>Sign out</button>
      </div>
    </aside>
    <div className="admin-main">
      {section === 'overview' && <Overview open={open} />}
      {section === 'orders' && <Orders />}
      {section === 'customers' && <Customers />}
      {section === 'products' && <Products />}
      {section === 'inbox' && <Inbox feedbackOnly={false} />}
      {section === 'feedback' && <Inbox feedbackOnly />}
      {section === 'traffic' && <Traffic />}
      {section === 'blog' && <Blog />}
      {section === 'social' && <Social />}
      {section === 'health' && <Health />}
    </div>
  </section>;
}

function Head({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="admin-head"><h1>{title}</h1>{children}</div>;
}

// ------------------------------------------------------------ overview

type HealthInfo = { store: string; stripe: 'none' | 'test' | 'live' | 'live-refused'; email: boolean; devLoginLinks: boolean; adminCount: number; shopOpen: boolean };
type OverviewData = {
  orders30: number; revenue30: number; toFulfil: number; practice: number; customers: number; newCustomers30: number;
  openMessages: number; views7: number; recentOrders: Order[]; health: HealthInfo;
};

function Overview({ open }: { open: (section: Section) => void }) {
  const { data, error } = useAdminData<OverviewData>('/api/admin/overview');
  if (!data) return <><Head title="Overview" /><Loading error={error} /></>;
  const warnings = healthWarnings(data.health);
  const tiles: [string, string, Section, string?][] = [
    ['To make and ship', String(data.toFulfil), 'orders', data.toFulfil ? 'Needs attention' : 'All caught up'],
    ['Orders, last 30 days', String(data.orders30), 'orders', data.practice ? `${data.practice} practice` : undefined],
    ['Sales, last 30 days', money(data.revenue30), 'orders', 'Paid orders, practice excluded'],
    ['Open messages', String(data.openMessages), 'inbox'],
    ['Customers', String(data.customers), 'customers', `${data.newCustomers30} new in 30 days`],
    ['Page views, 7 days', String(data.views7), 'traffic'],
  ];
  return <>
    <Head title="Overview" />
    {warnings.length > 0 && <div className="admin-warnings">{warnings.map((warning) => <p key={warning}>⚠ {warning}</p>)}<button type="button" onClick={() => open('health')}>System health →</button></div>}
    <div className="admin-tiles">{tiles.map(([label, value, target, note]) => <button key={label} type="button" className="admin-tile" onClick={() => open(target)}>
      <span>{label}</span><strong>{value}</strong>{note && <small>{note}</small>}
    </button>)}</div>
    <h2>Recent orders</h2>
    {data.recentOrders.length ? <OrderTable orders={data.recentOrders} onOpen={() => open('orders')} /> : <p className="admin-muted">No orders yet.</p>}
  </>;
}

function healthWarnings(health: HealthInfo) {
  const warnings: string[] = [];
  if (health.store.startsWith('Local')) warnings.push('Data is stored in a local file on this Mac. Connect a hosted database before going live.');
  if (health.stripe === 'none') warnings.push('Payments aren’t connected (no Stripe key). Checkout offers practice orders only.');
  if (health.stripe === 'live-refused') warnings.push('A live Stripe key is set but live payments aren’t switched on.');
  if (!health.email) warnings.push('No email service: sign-in links and shipping emails can’t be sent.');
  return warnings;
}

// ------------------------------------------------------------ orders

const STATUS_FILTERS: (OrderStatus | 'all' | 'open')[] = ['open', 'all', 'paid', 'in-production', 'shipped', 'delivered', 'cancelled', 'refunded', 'awaiting-payment'];

function StatusBadge({ order }: { order: Pick<Order, 'status' | 'practice'> }) {
  return <span className={`admin-badge status-${order.status}`}>{ORDER_STATUS_LABELS[order.status]}{order.practice ? ' · practice' : ''}</span>;
}

function OrderTable({ orders, onOpen }: { orders: Order[]; onOpen: (order: Order) => void }) {
  return <div className="admin-table-wrap"><table className="admin-table">
    <thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th></tr></thead>
    <tbody>{orders.map((order) => <tr key={order.number} onClick={() => onOpen(order)} tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter') onOpen(order); }}>
      <td className="admin-mono">{order.number}</td>
      <td>{dateTime(order.createdAt)}</td>
      <td>{order.delivery.firstName} {order.delivery.lastName}<br /><small>{order.email}</small></td>
      <td>{order.lines.reduce((sum, line) => sum + line.quantity, 0)}</td>
      <td>{money(order.total)}</td>
      <td><StatusBadge order={order} /></td>
    </tr>)}</tbody>
  </table></div>;
}

function Orders() {
  const { data, error, reload, setData } = useAdminData<{ orders: Order[] }>('/api/admin/orders');
  const [filter, setFilter] = useState<(typeof STATUS_FILTERS)[number]>('open');
  const [query, setQuery] = useState('');
  const [openNumber, setOpenNumber] = useState<string | null>(null);
  const orders = useMemo(() => (data?.orders || []).filter((order) =>
    (filter === 'all' || (filter === 'open' ? ['paid', 'in-production'].includes(order.status) : order.status === filter))
    && `${order.number} ${order.email} ${order.delivery.firstName} ${order.delivery.lastName}`.toLowerCase().includes(query.toLowerCase())), [data, filter, query]);
  const current = data?.orders.find((order) => order.number === openNumber);

  if (!data) return <><Head title="Orders" /><Loading error={error} /></>;
  if (current) {
    return <OrderDetail order={current} onBack={() => setOpenNumber(null)} onSaved={(order) => setData({ orders: data.orders.map((item) => item.number === order.number ? order : item) })} />;
  }
  return <>
    <Head title="Orders"><button type="button" className="admin-secondary" onClick={reload}>Refresh</button></Head>
    <div className="admin-filters">
      <select value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)} aria-label="Filter by status">
        {STATUS_FILTERS.map((item) => <option key={item} value={item}>{item === 'open' ? 'To make and ship' : item === 'all' ? 'All orders' : ORDER_STATUS_LABELS[item]}</option>)}
      </select>
      <input type="search" placeholder="Search order, name or email" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search orders" />
    </div>
    {orders.length ? <OrderTable orders={orders} onOpen={(order) => setOpenNumber(order.number)} /> : <p className="admin-muted">No orders here.</p>}
  </>;
}

const NEXT_STEPS: OrderStatus[] = ['paid', 'in-production', 'shipped', 'delivered', 'cancelled', 'refunded'];

function OrderDetail({ order, onBack, onSaved }: { order: Order; onBack: () => void; onSaved: (order: Order) => void }) {
  const [status, setStatus] = useState<OrderStatus>(order.status);
  const [tracking, setTracking] = useState({ carrier: order.tracking?.carrier || '', number: order.tracking?.number || '', url: order.tracking?.url || '' });
  const [note, setNote] = useState(order.adminNote || '');
  const [notify, setNotify] = useState(true);
  const [state, setState] = useState('');
  const editable = order.status !== 'awaiting-payment';

  async function save() {
    setState('Saving…');
    const result = await api<{ order: Order; notified: boolean }>(`/api/admin/orders/${order.number}`, {
      method: 'PATCH', body: { status, tracking: tracking.number ? tracking : undefined, adminNote: note, notify },
    });
    if (!result.ok) { setState(result.error); return; }
    onSaved(result.data.order);
    setState(result.data.notified ? 'Saved. The customer was emailed.' : 'Saved.');
  }

  const d = order.delivery;
  return <>
    <button type="button" className="admin-back" onClick={onBack}>← All orders</button>
    <Head title={`Order ${order.number}`}><StatusBadge order={order} /></Head>
    <div className="admin-detail">
      <div>
        <OrderTracker order={order} />
        {order.lines.some((line) => line.usesOwnImages) && <p className="admin-warning-inline">⚠ A design uses the customer’s own image, which isn’t stored with the order yet. Ask the customer to email it before printing.</p>}
      </div>
      <div className="admin-panel">
        <h2>Customer</h2>
        <p>{d.firstName} {d.lastName}<br /><a href={`mailto:${order.email}?subject=${encodeURIComponent(`Your SJT order ${order.number}`)}`}>{order.email}</a>{d.phone && <><br />{d.phone}</>}</p>
        <p>{d.line1}{d.line2 && <><br />{d.line2}</>}<br />{[d.city, d.region, d.postcode].filter(Boolean).join(', ')}<br />{d.country}</p>
        <h2>Payment</h2>
        <p>{order.practice ? 'Practice order, nothing charged.' : order.paymentId
          ? <>Stripe {order.testMode ? '(test)' : ''}: <a href={`https://dashboard.stripe.com/${order.testMode ? 'test/' : ''}payments/${order.paymentId}`} target="_blank" rel="noopener noreferrer">view payment</a></>
          : '—'}<br />Subtotal {money(order.subtotal)} · Shipping {order.shipping ? money(order.shipping) : 'free'} · <strong>Total {money(order.total)}</strong></p>
        {editable ? <>
          <h2>Update</h2>
          <label className="admin-field"><span>Status</span><select value={status} onChange={(event) => setStatus(event.target.value as OrderStatus)}>{NEXT_STEPS.map((item) => <option key={item} value={item}>{ORDER_STATUS_LABELS[item]}</option>)}</select></label>
          {(status === 'shipped' || order.tracking) && <>
            <label className="admin-field"><span>Carrier</span><input value={tracking.carrier} onChange={(event) => setTracking({ ...tracking, carrier: event.target.value })} placeholder="USPS, UPS, DHL…" /></label>
            <label className="admin-field"><span>Tracking number</span><input value={tracking.number} onChange={(event) => setTracking({ ...tracking, number: event.target.value })} /></label>
            <label className="admin-field"><span>Tracking link (optional)</span><input value={tracking.url} onChange={(event) => setTracking({ ...tracking, url: event.target.value })} placeholder="https://…" /></label>
          </>}
          {status !== order.status && ['shipped', 'delivered', 'cancelled', 'refunded'].includes(status) && <label className="admin-check"><input type="checkbox" checked={notify} onChange={(event) => setNotify(event.target.checked)} /> Email the customer about this change</label>}
          {status === 'refunded' && <p className="admin-muted">Marking refunded doesn’t move money. Refund the payment in Stripe first.</p>}
          <label className="admin-field"><span>Private note (only admins see this)</span><textarea rows={3} value={note} onChange={(event) => setNote(event.target.value)} /></label>
          <button type="button" className="admin-primary" onClick={save}>Save changes</button>
          {state && <p className="admin-muted" role="status">{state}</p>}
        </> : <p className="admin-muted">Waiting for the customer to finish paying. Nothing to do yet.</p>}
        <h2>History</h2>
        <ul className="admin-history">{order.events.map((event, index) => <li key={index}>{dateTime(event.at)} · {ORDER_STATUS_LABELS[event.status]}</li>)}</ul>
      </div>
    </div>
  </>;
}

// ------------------------------------------------------------ customers

type CustomerRow = Customer & { isAdmin: boolean; orderCount: number; spent: number; lastOrderAt?: string };

function Customers() {
  const { data, error } = useAdminData<{ customers: CustomerRow[] }>('/api/admin/customers');
  const [query, setQuery] = useState('');
  if (!data) return <><Head title="Customers" /><Loading error={error} /></>;
  const rows = data.customers.filter((customer) => `${customer.email} ${customer.name || ''}`.toLowerCase().includes(query.toLowerCase()));
  return <>
    <Head title="Customers" />
    <p className="admin-muted">Anyone who has ordered or signed in. Guest orders are matched by email.</p>
    <div className="admin-filters"><input type="search" placeholder="Search name or email" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search customers" /></div>
    <div className="admin-table-wrap"><table className="admin-table">
      <thead><tr><th>Customer</th><th>Orders</th><th>Spent</th><th>Last order</th><th>Last signed in</th><th>Joined</th></tr></thead>
      <tbody>{rows.map((customer) => <tr key={customer.email}>
        <td>{customer.name || '—'}{customer.isAdmin && <span className="admin-badge">admin</span>}<br /><a href={`mailto:${customer.email}`}>{customer.email}</a></td>
        <td>{customer.orderCount}</td><td>{money(customer.spent)}</td><td>{date(customer.lastOrderAt)}</td><td>{date(customer.lastSignInAt)}</td><td>{date(customer.createdAt)}</td>
      </tr>)}</tbody>
    </table></div>
  </>;
}

// ------------------------------------------------------------ products

type ProductRow = { id: string; name: string; category: string; stage: string; status: ProductStatus; price?: number };

function Products() {
  const { data, error, setData } = useAdminData<{ products: ProductRow[] }>('/api/admin/products');
  const [drafts, setDrafts] = useState<Record<string, { status: ProductStatus; price: string }>>({});
  const [messages, setMessages] = useState<Record<string, string>>({});
  if (!data) return <><Head title="Products" /><Loading error={error} /></>;

  const draftFor = (row: ProductRow) => drafts[row.id] || { status: row.status, price: row.price ? (row.price / 100).toFixed(2) : '' };
  async function save(row: ProductRow) {
    const draft = draftFor(row);
    const price = draft.price ? Math.round(Number(draft.price) * 100) : undefined;
    const result = await api<{ product: ProductRow }>(`/api/admin/products/${row.id}`, { method: 'PATCH', body: { status: draft.status, price } });
    if (!result.ok) { setMessages({ ...messages, [row.id]: result.error }); return; }
    setData({ products: data!.products.map((item) => item.id === row.id ? { ...item, ...result.data.product } : item) });
    setDrafts(({ [row.id]: _done, ...rest }) => rest);
    setMessages({ ...messages, [row.id]: 'Saved' });
    void refreshProductSettings();
  }

  return <>
    <Head title="Products" />
    <p className="admin-muted"><strong>Available</strong>: shows in the shop and can be bought. <strong>Coming soon</strong>: shows, can’t be bought yet. <strong>Hidden</strong>: not shown. Prices are test prices until launch. Product descriptions, options and photos are edited in <code>content/shop-catalog.ts</code>.</p>
    <div className="admin-table-wrap"><table className="admin-table">
      <thead><tr><th>Product</th><th>Stage</th><th>In the shop</th><th>Price (USD)</th><th /></tr></thead>
      <tbody>{data.products.map((row) => {
        const draft = draftFor(row);
        const changed = Boolean(drafts[row.id]);
        return <tr key={row.id}>
          <td><a href={`/shop/${row.id}`} target="_blank" rel="noopener noreferrer">{row.name}</a><br /><small>{row.category}</small></td>
          <td><small>{row.stage}</small></td>
          <td><select value={draft.status} onChange={(event) => setDrafts({ ...drafts, [row.id]: { ...draft, status: event.target.value as ProductStatus } })} aria-label={`${row.name} status`}>
            <option value="available">Available</option><option value="coming-soon">Coming soon</option><option value="hidden">Hidden</option>
          </select></td>
          <td><input className="admin-price" inputMode="decimal" value={draft.price} onChange={(event) => setDrafts({ ...drafts, [row.id]: { ...draft, price: event.target.value } })} aria-label={`${row.name} price`} /></td>
          <td>{changed ? <button type="button" className="admin-primary small" onClick={() => save(row)}>Save</button> : <small className="admin-muted">{messages[row.id] || ''}</small>}{changed && messages[row.id] && messages[row.id] !== 'Saved' && <small className="admin-error">{messages[row.id]}</small>}</td>
        </tr>;
      })}</tbody>
    </table></div>
  </>;
}

// ------------------------------------------------------------ inbox and feedback

function Inbox({ feedbackOnly }: { feedbackOnly: boolean }) {
  const { data, error, setData, reload } = useAdminData<{ messages: Message[] }>('/api/admin/messages');
  const [topic, setTopic] = useState<MessageTopic | 'all'>('all');
  const [showClosed, setShowClosed] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const title = feedbackOnly ? 'Feedback' : 'Inbox';
  if (!data) return <><Head title={title} /><Loading error={error} /></>;

  const list = data.messages.filter((message) => (feedbackOnly ? message.topic === 'feedback' : topic === 'all' || message.topic === topic) && (showClosed || message.status !== 'closed'));
  async function update(message: Message, change: Partial<Message>) {
    const result = await api<{ message: Message }>(`/api/admin/messages/${message.id}`, { method: 'PATCH', body: change });
    if (result.ok) setData({ messages: data!.messages.map((item) => item.id === message.id ? result.data.message : item) });
  }
  const rated = data.messages.filter((message) => message.topic === 'feedback' && message.rating);
  const average = rated.length ? rated.reduce((sum, message) => sum + (message.rating || 0), 0) / rated.length : 0;

  return <>
    <Head title={title}><button type="button" className="admin-secondary" onClick={reload}>Refresh</button></Head>
    {feedbackOnly
      ? <p className="admin-muted">From the feedback option on the Customer Support page.{rated.length ? ` Average rating ${average.toFixed(1)} of 5 from ${rated.length}.` : ''}</p>
      : <p className="admin-muted">Customer support, returns, product questions and advertising enquiries sent through the site. Reply by email; replies go from your own email app.</p>}
    <div className="admin-filters">
      {!feedbackOnly && <select value={topic} onChange={(event) => setTopic(event.target.value as typeof topic)} aria-label="Filter by topic">
        <option value="all">All topics</option>{Object.entries(MESSAGE_TOPICS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>}
      <label className="admin-check"><input type="checkbox" checked={showClosed} onChange={(event) => setShowClosed(event.target.checked)} /> Show closed</label>
    </div>
    {!list.length && <p className="admin-muted">Nothing here.</p>}
    <ul className="admin-messages">{list.map((message) => {
      const isOpen = openId === message.id;
      return <li key={message.id} className={`status-${message.status}`}>
        <button type="button" className="admin-message-head" onClick={() => { setOpenId(isOpen ? null : message.id); if (message.status === 'new') void update(message, { status: 'open' }); }} aria-expanded={isOpen}>
          <span className="admin-badge">{message.status}</span>
          <strong>{message.name || message.email}</strong>
          <span>{MESSAGE_TOPICS[message.topic]}{message.orderNumber ? ` · ${message.orderNumber}` : ''}{message.rating ? ` · ${'★'.repeat(message.rating)}` : ''}</span>
          <small>{dateTime(message.createdAt)}</small>
        </button>
        {isOpen && <div className="admin-message-body">
          <p className="admin-message-text">{message.message}</p>
          <div className="admin-message-actions">
            <a className="admin-primary small" href={`mailto:${message.email}?subject=${encodeURIComponent(`Re: ${MESSAGE_TOPICS[message.topic]}${message.orderNumber ? ` (${message.orderNumber})` : ''}`)}`}>Reply by email</a>
            {message.status !== 'closed'
              ? <button type="button" className="admin-secondary" onClick={() => update(message, { status: 'closed' })}>Mark done</button>
              : <button type="button" className="admin-secondary" onClick={() => update(message, { status: 'open' })}>Reopen</button>}
          </div>
          <NoteEditor initial={message.adminNote || ''} onSave={(adminNote) => update(message, { adminNote })} />
        </div>}
      </li>;
    })}</ul>
  </>;
}

function NoteEditor({ initial, onSave }: { initial: string; onSave: (note: string) => void }) {
  const [note, setNote] = useState(initial);
  return <label className="admin-field"><span>Private note</span>
    <textarea rows={2} value={note} onChange={(event) => setNote(event.target.value)} onBlur={() => { if (note !== initial) onSave(note); }} />
  </label>;
}

// ------------------------------------------------------------ traffic

function Traffic() {
  const { data, error } = useAdminData<{ days: TrafficDay[] }>('/api/admin/traffic');
  if (!data) return <><Head title="Traffic" /><Loading error={error} /></>;
  // Last 30 days, including days with no visits.
  const byDate = new Map(data.days.map((day) => [day.date, day]));
  const days = Array.from({ length: 30 }, (_, index) => {
    const key = new Date(Date.now() - (29 - index) * 86_400_000).toISOString().slice(0, 10);
    return byDate.get(key) || { date: key, total: 0, views: {}, refs: {} };
  });
  const max = Math.max(1, ...days.map((day) => day.total));
  const sum = (pick: (day: TrafficDay) => Record<string, number>) => {
    const totals: Record<string, number> = {};
    days.forEach((day) => Object.entries(pick(day)).forEach(([key, value]) => { totals[key] = (totals[key] || 0) + value; }));
    return Object.entries(totals).sort((a, b) => b[1] - a[1]).slice(0, 10);
  };
  const pages = sum((day) => day.views);
  const refs = sum((day) => day.refs);
  const total = days.reduce((count, day) => count + day.total, 0);

  return <>
    <Head title="Traffic" />
    <p className="admin-muted">Page views counted by SJT itself: which page, and which site sent the visitor. No cookies and nothing about who the visitor is. For visitor numbers, countries and devices, turn on Cloudflare Web Analytics once the site is hosted (also cookie-free).</p>
    <div className="admin-tiles"><div className="admin-tile"><span>Page views, 30 days</span><strong>{total}</strong></div><div className="admin-tile"><span>Today</span><strong>{days[29].total}</strong></div></div>
    <figure className="admin-chart" aria-label={`Page views per day for the last 30 days, ${total} in total`}>
      <div className="admin-bars">{days.map((day) => <div key={day.date} className="admin-bar" style={{ height: `${(day.total / max) * 100}%` }} title={`${day.date}: ${day.total}`} />)}</div>
      <figcaption><span>{date(days[0].date)}</span><span>Today</span></figcaption>
    </figure>
    <div className="admin-two">
      <div><h2>Top pages</h2>{pages.length ? <ol className="admin-ranked">{pages.map(([page, count]) => <li key={page}><span>{page}</span><b>{count}</b></li>)}</ol> : <p className="admin-muted">No views yet.</p>}</div>
      <div><h2>Where visitors came from</h2>{refs.length ? <ol className="admin-ranked">{refs.map(([ref, count]) => <li key={ref}><span>{ref}</span><b>{count}</b></li>)}</ol> : <p className="admin-muted">No other sites yet. Direct visits and searches without a referrer aren’t listed.</p>}</div>
    </div>
  </>;
}

// ------------------------------------------------------------ blog

function Blog() {
  const published = recipes.filter((recipe) => !recipe.draft);
  const drafts = recipes.filter((recipe) => recipe.draft);
  return <>
    <Head title="Blog" />
    <p className="admin-muted">{published.length} published, {drafts.length} draft{drafts.length === 1 ? '' : 's'}{import.meta.env.DEV ? '' : ' (drafts only show here in the local preview)'}. Recipes are Markdown files in <code>content/recipes/</code>: edit a file, then commit and push to publish. How to write one: <code>content/README.md</code>. A drafts-and-publish editor here is on the to-do list.</p>
    <div className="admin-table-wrap"><table className="admin-table">
      <thead><tr><th /><th>Recipe</th><th>Type</th><th>Goal</th><th>Status</th></tr></thead>
      <tbody>{[...drafts, ...published].map((recipe) => <tr key={recipe.id}>
        <td><img className="admin-thumb" src={recipe.image.replace('w=1000', 'w=120')} alt="" loading="lazy" /></td>
        <td><a href={recipePath(recipe.id)} target="_blank" rel="noopener noreferrer">{recipe.title}</a><br /><small className="admin-mono">{recipe.id}</small></td>
        <td>{recipe.type}</td><td>{recipe.goal}</td>
        <td><span className={`admin-badge ${recipe.draft ? 'status-awaiting-payment' : 'status-delivered'}`}>{recipe.draft ? 'Draft' : 'Published'}</span></td>
      </tr>)}</tbody>
    </table></div>
  </>;
}

// ------------------------------------------------------------ social, email and forms

function Social() {
  const networks = ['TikTok', 'YouTube', 'Pinterest', 'Facebook', 'Instagram'];
  return <>
    <Head title="Social & email" />
    <h2>Social profiles</h2>
    <p className="admin-muted">Shown as icons in the site footer. Set them in <code>.env.local</code> (<code>VITE_SJT_TIKTOK_URL</code> and so on), then rebuild. Followers and post insights are in each platform’s own app.</p>
    <ul className="admin-checklist">{networks.map((name) => {
      const profile = socialProfiles.find((item) => item.name === name);
      return <li key={name} className={profile ? 'ok' : 'off'}><span>{profile ? '✓' : '○'}</span><strong>{name}</strong>{profile ? <a href={profile.url} target="_blank" rel="noopener noreferrer">{profile.url}</a> : <em>Not set</em>}</li>;
    })}</ul>
    <h2>Email list</h2>
    <ul className="admin-checklist"><li className={newsletter ? 'ok' : 'off'}><span>{newsletter ? '✓' : '○'}</span><strong>Newsletter signup</strong>{newsletter ? <em>{newsletter.provider}: subscribers are managed in that service</em> : <em>Not set up, so the signup box is hidden</em>}</li></ul>
    <h2>Contact addresses</h2>
    <ul className="admin-checklist">
      <li className={site.advertEmail ? 'ok' : 'off'}><span>{site.advertEmail ? '✓' : '○'}</span><strong>Advertising</strong>{site.advertEmail ? <em>{site.advertEmail}</em> : <em>Not set: the Advertise page says enquiries open soon</em>}</li>
      <li className={site.contactEmail ? 'ok' : 'off'}><span>{site.contactEmail ? '✓' : '○'}</span><strong>Privacy contact</strong>{site.contactEmail ? <em>{site.contactEmail}</em> : <em>Not set</em>}</li>
    </ul>
  </>;
}

// ------------------------------------------------------------ system health

function Health() {
  const { data, error } = useAdminData<HealthInfo>('/api/admin/health');
  if (!data) return <><Head title="System health" /><Loading error={error} /></>;
  const checks: [boolean, string, string][] = [
    [!data.store.startsWith('Local') && data.store !== 'None', 'Database', data.store.startsWith('Local') ? `${data.store}. Fine for testing on this Mac; the live site needs a hosted database.` : data.store],
    [data.stripe === 'test' || data.stripe === 'live', 'Payments (Stripe)', { none: 'Not connected: checkout offers practice orders only. See docs/CHECKOUT.md.', test: 'Test mode: test cards only, no real money.', live: 'LIVE: real payments are on.', 'live-refused': 'A live key is set but live payments aren’t switched on (SJT_ALLOW_LIVE_PAYMENTS).' }[data.stripe]],
    [data.email, 'Email service', data.email ? 'Sign-in links and shipping emails are sent.' : data.devLoginLinks ? 'Not set up. On this Mac, sign-in links show on the page instead.' : 'Not set up: customers can’t sign in.'],
    [data.shopOpen, 'Shop open to customers', data.shopOpen ? 'Open (SJT_SHOP_OPEN=true): customers can sign in, order and send messages.' : 'Closed until launch: only admins can sign in, order or send messages. Set SJT_SHOP_OPEN=true to open it.'],
    [data.adminCount > 0, 'Admins', `${data.adminCount} admin email${data.adminCount === 1 ? '' : 's'} (SJT_ADMIN_EMAILS).`],
    [Boolean(import.meta.env.VITE_MAPBOX_ACCESS_TOKEN), 'Nearby map (Mapbox)', import.meta.env.VITE_MAPBOX_ACCESS_TOKEN ? 'Token set. Remember to restrict it to your web addresses.' : 'No token: the Nearby map can’t load.'],
    [Boolean(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY), 'Stripe card form', import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY ? 'Publishable key set.' : 'No publishable key (VITE_STRIPE_PUBLISHABLE_KEY).'],
    [Boolean(newsletter), 'Newsletter', newsletter ? `Using ${newsletter.provider}.` : 'Not set up (optional).'],
  ];
  return <>
    <Head title="System health" />
    <p className="admin-muted">What’s connected and what still needs setting up. Settings live in <code>.env.local</code> on this Mac, and in the hosting settings once live.</p>
    <ul className="admin-checklist">{checks.map(([ok, label, detail]) => <li key={label} className={ok ? 'ok' : 'off'}><span>{ok ? '✓' : '○'}</span><strong>{label}</strong><em>{detail}</em></li>)}</ul>
  </>;
}
