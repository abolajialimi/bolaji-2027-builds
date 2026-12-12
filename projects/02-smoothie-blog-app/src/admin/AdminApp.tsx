// SJT admin: run the shop and the site from one place. Signed-in admins only (emails listed
// in SJT_ADMIN_EMAILS); the server checks this on every request, not just this page.

import { useCallback, useEffect, useMemo, useState, type MouseEvent, type ReactNode } from 'react';
import { money, stockOptionNames, type OptionStock, type ProductStatus } from '../../content/shop-pricing';
import { products } from '../../content/shop-catalog';
import {
  MESSAGE_TOPICS, ORDER_STATUS_LABELS,
  publicOrder, type AuditEntry, type Customer, type EmailRecord, type Message, type MessageTopic, type Order, type OrderStatus, type TrafficDay,
} from '../../server/types';
import { downloadCsv, PackingSlips, RefundPanel } from './OrderTools';
import { Blog } from './RecipeEditor';
import { LaunchBoard } from './LaunchBoard';
import { OrderTracker } from '../account/OrderTracker';
import { SignIn } from '../account/AccountPages';
import { api, signOut, useSession } from '../serverApi';
import { refreshProductSettings } from '../shop/settings';
import { newsletter, site, socialProfiles } from '../siteConfig';
import './admin.css';

type Nav = { onNavigate: (event: MouseEvent<HTMLAnchorElement>) => void };

const SECTIONS = [
  ['overview', 'Overview'], ['board', 'Launch board'], ['orders', 'Orders'], ['customers', 'Customers'], ['products', 'Products'],
  ['inbox', 'Inbox'], ['feedback', 'Feedback'], ['emails', 'Emails'], ['traffic', 'Traffic'], ['blog', 'Blog'], ['social', 'Social & email'], ['activity', 'Activity'], ['health', 'System health'],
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
  // An order or message to open straight away (from the overview, a customer page or an email link).
  const [focus, setFocus] = useState<string | undefined>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('order') || params.get('message') || undefined;
  });
  const [visit, setVisit] = useState(0);
  useEffect(() => { document.title = 'Admin — SJT'; }, []);

  function open(next: Section, target?: string) {
    setSection(next);
    setFocus(target);
    setVisit((count) => count + 1);
    const param = target ? `&${next === 'orders' ? 'order' : 'message'}=${encodeURIComponent(target)}` : '';
    history.replaceState(history.state, '', next === 'overview' && !target ? '/admin' : `/admin?section=${next}${param}`);
    window.scrollTo(0, 0);
  }

  if (session.loading) return <section className="admin-gate"><p className="admin-muted">Loading…</p></section>;
  if (!session.signedIn) return <section className="admin-gate"><SignIn next="/admin" title="Admin sign-in" intro="Sign in with an admin email to manage SJT." /></section>;
  // Team members (interns): the launch board only.
  if (!session.isAdmin && session.isTeam) {
    return <section className="admin admin-team">
      <div className="admin-main">
        <p className="section-kicker">SJT TEAM · {session.email} · <button type="button" className="account-text-button" onClick={() => void signOut()}>Sign out</button></p>
        <LaunchBoard head={(title, children) => <Head title={title}>{children}</Head>} />
      </div>
    </section>;
  }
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
      {section === 'board' && <LaunchBoard key={visit} head={(title, children) => <Head title={title}>{children}</Head>} />}
      {section === 'orders' && <Orders key={visit} focus={focus} />}
      {section === 'customers' && <Customers key={visit} openOrder={(number) => open('orders', number)} />}
      {section === 'products' && <Products />}
      {section === 'inbox' && <Inbox key={visit} feedbackOnly={false} focus={focus} />}
      {section === 'feedback' && <Inbox key={visit} feedbackOnly focus={focus} />}
      {section === 'emails' && <Emails />}
      {section === 'activity' && <Activity />}
      {section === 'traffic' && <Traffic />}
      {section === 'blog' && <Blog key={visit} head={(title, children) => <Head title={title}>{children}</Head>} />}
      {section === 'social' && <Social />}
      {section === 'health' && <Health />}
    </div>
  </section>;
}

function Head({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="admin-head"><h1>{title}</h1>{children}</div>;
}

// ------------------------------------------------------------ overview

type HealthInfo = { store: string; files: string; recipes: string; stripe: 'none' | 'test' | 'live' | 'live-refused'; email: boolean; devLoginLinks: boolean; adminCount: number; shopOpen: boolean };
type OverviewData = {
  orders30: number; revenue30: number; toFulfil: number; practice: number; customers: number; newCustomers30: number;
  openMessages: number; views7: number; recentOrders: Order[]; health: HealthInfo;
  attention: {
    waiting: { number: string; since: string; name: string }[];
    noTracking: { number: string; name: string }[];
    missingFiles: { number: string; name: string }[];
    unanswered: { id: string; since: string; name: string; topic: string }[];
    lowStock: { id: string; name: string; left: number }[];
  };
};

function Overview({ open }: { open: (section: Section, target?: string) => void }) {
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
    <NeedsAttention attention={data.attention} open={open} />
    <div className="admin-tiles">{tiles.map(([label, value, target, note]) => <button key={label} type="button" className="admin-tile" onClick={() => open(target)}>
      <span>{label}</span><strong>{value}</strong>{note && <small>{note}</small>}
    </button>)}</div>
    <h2>Recent orders</h2>
    {data.recentOrders.length ? <OrderTable orders={data.recentOrders} onOpen={(order) => open('orders', order.number)} /> : <p className="admin-muted">No orders yet.</p>}
  </>;
}

const ago = (iso: string) => {
  const hours = Math.floor((Date.now() - Date.parse(iso)) / 3_600_000);
  return hours < 48 ? `${hours} h` : `${Math.floor(hours / 24)} days`;
};

function NeedsAttention({ attention, open }: { attention: OverviewData['attention']; open: (section: Section, target?: string) => void }) {
  const groups: { title: string; hint: string; items: { key: string; label: string; detail?: string; go: () => void }[] }[] = [
    { title: 'Paid over 2 days ago, not started', hint: 'Start making these, or mark them Being made.', items: attention.waiting.map((item) => ({ key: item.number, label: `${item.number} · ${item.name}`, detail: `paid ${ago(item.since)} ago`, go: () => open('orders', item.number) })) },
    { title: 'Messages with no reply after 24 hours', hint: 'Reply from the inbox.', items: attention.unanswered.map((item) => ({ key: item.id, label: `${item.name} · ${item.topic}`, detail: `${ago(item.since)} ago`, go: () => open('inbox', item.id) })) },
    { title: 'Customer image missing', hint: 'The print file didn’t upload: ask the customer for their image.', items: attention.missingFiles.map((item) => ({ key: item.number, label: `${item.number} · ${item.name}`, go: () => open('orders', item.number) })) },
    { title: 'Low on stock', hint: 'Restock, or set more in Products. Below zero means more was sold than you had.', items: attention.lowStock.map((item) => ({ key: item.name, label: item.name, detail: item.left <= 0 ? (item.left < 0 ? `oversold by ${-item.left}` : 'sold out') : `${item.left} left`, go: () => open('products') })) },
    { title: 'Shipped without tracking', hint: 'Add the tracking number so the customer can follow it.', items: attention.noTracking.map((item) => ({ key: item.number, label: `${item.number} · ${item.name}`, go: () => open('orders', item.number) })) },
  ].filter((group) => group.items.length);
  if (!groups.length) return <p className="admin-all-clear">✓ Nothing needs attention right now.</p>;
  return <section className="admin-attention" aria-labelledby="attention-title">
    <h2 id="attention-title">Needs attention</h2>
    <div className="admin-attention-groups">{groups.map((group) => <div key={group.title} className="admin-attention-group">
      <h3>{group.title} <b>{group.items.length}</b></h3><p className="admin-muted">{group.hint}</p>
      <ul>{group.items.slice(0, 6).map((item) => <li key={item.key}><button type="button" onClick={item.go}>{item.label}</button>{item.detail && <small>{item.detail}</small>}</li>)}</ul>
      {group.items.length > 6 && <small className="admin-muted">and {group.items.length - 6} more</small>}
    </div>)}</div>
  </section>;
}

function healthWarnings(health: HealthInfo) {
  const warnings: string[] = [];
  if (health.store.startsWith('Local')) warnings.push('Data is stored in a local file on this Mac. Connect a hosted database before going live.');
  if (health.stripe === 'none') warnings.push('Payments aren’t connected (no Stripe key). Checkout offers practice orders only.');
  if (health.stripe === 'live-refused') warnings.push('A live Stripe key is set but live payments aren’t switched on.');
  if (!health.email) warnings.push(health.devLoginLinks ? 'No email service: nothing is really emailed. On this Mac each email is kept in Emails so you can read it.' : 'No email service: customers get no sign-in links, order confirmations or replies.');
  return warnings;
}

// ------------------------------------------------------------ orders

const STATUS_FILTERS: (OrderStatus | 'all' | 'open')[] = ['open', 'all', 'paid', 'in-production', 'shipped', 'delivered', 'cancelled', 'refunded', 'awaiting-payment'];

function StatusBadge({ order }: { order: Pick<Order, 'status' | 'practice'> }) {
  return <span className={`admin-badge status-${order.status}`}>{ORDER_STATUS_LABELS[order.status]}{order.practice ? ' · practice' : ''}</span>;
}

function OrderTable({ orders, onOpen, selected, onToggle }: { orders: Order[]; onOpen: (order: Order) => void; selected?: string[]; onToggle?: (numbers: string[], on: boolean) => void }) {
  const all = onToggle && orders.length > 0 && orders.every((order) => selected?.includes(order.number));
  return <div className="admin-table-wrap"><table className="admin-table">
    <thead><tr>{onToggle && <th><input type="checkbox" aria-label="Select all orders shown" checked={Boolean(all)} onChange={(event) => onToggle(orders.map((order) => order.number), event.target.checked)} /></th>}<th>Order</th><th>Date</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th></tr></thead>
    <tbody>{orders.map((order) => <tr key={order.number} onClick={() => onOpen(order)} tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter') onOpen(order); }}>
      {onToggle && <td onClick={(event) => event.stopPropagation()}><input type="checkbox" aria-label={`Select ${order.number}`} checked={Boolean(selected?.includes(order.number))} onChange={(event) => onToggle([order.number], event.target.checked)} /></td>}
      <td className="admin-mono">{order.number}</td>
      <td>{dateTime(order.createdAt)}</td>
      <td>{order.delivery.firstName} {order.delivery.lastName}<br /><small>{order.email}</small></td>
      <td>{order.lines.reduce((sum, line) => sum + line.quantity, 0)}{order.lines.some((line) => line.usesOwnImages && !line.printFileId) && <span className="admin-flag" title="A customer image is missing"> ⚠</span>}</td>
      <td>{money(order.total)}{order.refunded ? <><br /><small>−{money(order.refunded)} refunded</small></> : null}</td>
      <td><StatusBadge order={order} /></td>
    </tr>)}</tbody>
  </table></div>;
}

const BULK_STATUSES: OrderStatus[] = ['in-production', 'shipped', 'delivered'];

function Orders({ focus }: { focus?: string }) {
  const { data, error, reload, setData } = useAdminData<{ orders: Order[] }>('/api/admin/orders');
  const [filter, setFilter] = useState<(typeof STATUS_FILTERS)[number]>(focus ? 'all' : 'open');
  const [query, setQuery] = useState('');
  const [openNumber, setOpenNumber] = useState<string | null>(focus || null);
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<OrderStatus>('shipped');
  const [bulkNotify, setBulkNotify] = useState(true);
  const [bulkState, setBulkState] = useState('');
  const [printing, setPrinting] = useState<Order[] | null>(null);
  const donePrinting = useCallback(() => setPrinting(null), []);
  const orders = useMemo(() => (data?.orders || []).filter((order) =>
    (filter === 'all' || (filter === 'open' ? ['paid', 'in-production'].includes(order.status) : order.status === filter))
    && `${order.number} ${order.email} ${order.delivery.firstName} ${order.delivery.lastName}`.toLowerCase().includes(query.toLowerCase())), [data, filter, query]);
  const current = data?.orders.find((order) => order.number === openNumber);
  const chosen = (data?.orders || []).filter((order) => selected.includes(order.number));
  const replace = (changed: Order[]) => data && setData({ orders: data.orders.map((item) => changed.find((order) => order.number === item.number) || item) });

  async function applyBulk() {
    setBulkState('Updating…');
    const result = await api<{ results: { number: string; ok: boolean; error?: string; notified?: boolean; order?: Order }[] }>('/api/admin/orders/bulk', { body: { numbers: selected, status: bulkStatus, notify: bulkNotify } });
    if (!result.ok) { setBulkState(result.error); return; }
    const done = result.data.results.filter((item) => item.ok);
    const failed = result.data.results.filter((item) => !item.ok);
    replace(done.map((item) => item.order!));
    setSelected(failed.map((item) => item.number));
    setBulkState(`${done.length} updated to ${ORDER_STATUS_LABELS[bulkStatus]}${done.some((item) => item.notified) ? `, ${done.filter((item) => item.notified).length} customer${done.filter((item) => item.notified).length === 1 ? '' : 's'} emailed` : ''}.${failed.length ? ` ${failed.length} couldn’t be changed: ${failed.map((item) => `${item.number} (${item.error})`).join(', ')}.` : ''}`);
  }

  if (!data) return <><Head title="Orders" /><Loading error={error} /></>;
  if (current) {
    return <OrderDetail order={current} onBack={() => setOpenNumber(null)} onSaved={(order) => replace([order])} />;
  }
  return <>
    <Head title="Orders"><button type="button" className="admin-secondary" onClick={() => downloadCsv(chosen.length ? chosen : orders)}>Export {chosen.length ? `${chosen.length} selected` : 'these'} (CSV)</button><button type="button" className="admin-secondary" onClick={reload}>Refresh</button></Head>
    <div className="admin-filters">
      <select value={filter} onChange={(event) => { setFilter(event.target.value as typeof filter); setSelected([]); }} aria-label="Filter by status">
        {STATUS_FILTERS.map((item) => <option key={item} value={item}>{item === 'open' ? 'To make and ship' : item === 'all' ? 'All orders' : ORDER_STATUS_LABELS[item]}</option>)}
      </select>
      <input type="search" placeholder="Search order, name or email" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search orders" />
    </div>
    {selected.length > 0 && <div className="admin-bulk" role="region" aria-label="Selected orders">
      <strong>{selected.length} selected</strong>
      <button type="button" className="admin-secondary" onClick={() => setPrinting(chosen)}>Print packing slips</button>
      <label>Mark as <select value={bulkStatus} onChange={(event) => setBulkStatus(event.target.value as OrderStatus)}>{BULK_STATUSES.map((item) => <option key={item} value={item}>{ORDER_STATUS_LABELS[item]}</option>)}</select></label>
      <label className="admin-check"><input type="checkbox" checked={bulkNotify} onChange={(event) => setBulkNotify(event.target.checked)} /> Email customers</label>
      <button type="button" className="admin-primary small" onClick={() => void applyBulk()}>Apply</button>
      <button type="button" className="account-text-button" onClick={() => { setSelected([]); setBulkState(''); }}>Clear</button>
      {bulkStatus === 'shipped' && <small className="admin-muted">Tracking numbers are added on each order.</small>}
    </div>}
    {bulkState && <p className="admin-muted" role="status">{bulkState}</p>}
    {orders.length ? <OrderTable orders={orders} onOpen={(order) => setOpenNumber(order.number)} selected={selected} onToggle={(numbers, on) => setSelected((current) => on ? [...new Set([...current, ...numbers])] : current.filter((item) => !numbers.includes(item)))} /> : <p className="admin-muted">No orders here.</p>}
    {printing && <PackingSlips orders={printing} onDone={donePrinting} />}
  </>;
}

const NEXT_STEPS: OrderStatus[] = ['paid', 'in-production', 'shipped', 'delivered', 'cancelled', 'refunded'];

function OrderDetail({ order, onBack, onSaved }: { order: Order; onBack: () => void; onSaved: (order: Order) => void }) {
  const [status, setStatus] = useState<OrderStatus>(order.status);
  const [tracking, setTracking] = useState({ carrier: order.tracking?.carrier || '', number: order.tracking?.number || '', url: order.tracking?.url || '' });
  const [note, setNote] = useState(order.adminNote || '');
  const [notify, setNotify] = useState(true);
  const [state, setState] = useState('');
  const [printing, setPrinting] = useState(false);
  const [refunding, setRefunding] = useState(false);
  const donePrinting = useCallback(() => setPrinting(false), []);
  const editable = order.status !== 'awaiting-payment';
  const needsStripeRefund = !order.practice && Boolean(order.paymentId) && (order.refunded || 0) < order.total;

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
    <Head title={`Order ${order.number}`}><StatusBadge order={order} /><button type="button" className="admin-secondary" onClick={() => setPrinting(true)}>Print packing slip</button></Head>
    {order.customerDeleted && <p className="admin-warning-inline">The customer asked for their data to be deleted on {date(order.customerDeleted)}. This order is kept as a tax record only.</p>}
    <div className="admin-detail">
      <div>
        <OrderTracker order={publicOrder(order)} />
        {order.lines.some((line) => line.printFileId) && <div className="admin-panel admin-files"><h2>Print files</h2><ul>{order.lines.map((line, index) => line.printFileId && <li key={index}><a href={`/api/admin/print-file/${line.printFileId}`} download>Download design: {line.name}</a></li>)}</ul></div>}
        {order.lines.some((line) => line.usesOwnImages && !line.printFileId) && <p className="admin-warning-inline">⚠ A design uses the customer’s own image and its print file didn’t upload. Ask the customer to email it before printing.</p>}
      </div>
      <div className="admin-panel">
        <h2>Customer</h2>
        <p>{d.firstName} {d.lastName}<br /><a href={`mailto:${order.email}?subject=${encodeURIComponent(`Your SJT order ${order.number}`)}`}>{order.email}</a>{d.phone && <><br />{d.phone}</>}</p>
        <p>{d.line1}{d.line2 && <><br />{d.line2}</>}<br />{[d.city, d.region, d.postcode].filter(Boolean).join(', ')}<br />{d.country}</p>
        <p className="admin-muted">{order.receiptSentAt ? `Order confirmation emailed ${dateTime(order.receiptSentAt)}.` : 'No order confirmation email on record.'}</p>
        <h2>Payment</h2>
        <p>{order.practice ? 'Practice order, nothing charged.' : order.paymentId
          ? <>Stripe {order.testMode ? '(test)' : ''}: <a href={`https://dashboard.stripe.com/${order.testMode ? 'test/' : ''}payments/${order.paymentId}`} target="_blank" rel="noopener noreferrer">view payment</a></>
          : '—'}<br />Subtotal {money(order.subtotal)} · Shipping {order.shipping ? money(order.shipping) : 'free'} · <strong>Total {money(order.total)}</strong></p>
        {order.refunds?.length ? <ul className="admin-history">{order.refunds.map((refund) => <li key={refund.at}>{dateTime(refund.at)} · Refunded {money(refund.amount)}{refund.reason ? ` · ${refund.reason}` : ''} · {refund.by}</li>)}</ul> : null}
        {editable && (refunding ? <RefundPanel order={order} onDone={(next, message) => { onSaved(next); setStatus(next.status); setRefunding(false); setState(message); }} />
          : (order.total - (order.refunded || 0)) > 0 && <button type="button" className="admin-secondary" onClick={() => setRefunding(true)}>Refund…</button>)}
        {editable ? <>
          <h2>Update</h2>
          <label className="admin-field"><span>Status</span><select value={status} onChange={(event) => setStatus(event.target.value as OrderStatus)}>{NEXT_STEPS.filter((item) => item !== 'refunded' || !needsStripeRefund || order.status === 'refunded').map((item) => <option key={item} value={item}>{ORDER_STATUS_LABELS[item]}</option>)}</select></label>
          {(status === 'shipped' || order.tracking) && <>
            <label className="admin-field"><span>Carrier</span><input value={tracking.carrier} onChange={(event) => setTracking({ ...tracking, carrier: event.target.value })} placeholder="USPS, UPS, DHL…" /></label>
            <label className="admin-field"><span>Tracking number</span><input value={tracking.number} onChange={(event) => setTracking({ ...tracking, number: event.target.value })} /></label>
            <label className="admin-field"><span>Tracking link (optional)</span><input value={tracking.url} onChange={(event) => setTracking({ ...tracking, url: event.target.value })} placeholder="https://…" /></label>
          </>}
          {status !== order.status && ['in-production', 'shipped', 'delivered', 'cancelled', 'refunded'].includes(status) && <label className="admin-check"><input type="checkbox" checked={notify} onChange={(event) => setNotify(event.target.checked)} /> Email the customer about this change</label>}
          {needsStripeRefund && <p className="admin-muted">To refund money, use Refund above: it sends the money back through Stripe and marks the order refunded.</p>}
          <label className="admin-field"><span>Private note (only admins see this)</span><textarea rows={3} value={note} onChange={(event) => setNote(event.target.value)} /></label>
          <button type="button" className="admin-primary" onClick={save}>Save changes</button>
          {state && <p className="admin-muted" role="status">{state}</p>}
        </> : <p className="admin-muted">Waiting for the customer to finish paying. Nothing to do yet. Unpaid checkouts are cleared after 3 days.</p>}
        <h2>History</h2>
        <ul className="admin-history">{order.events.map((event, index) => <li key={index}>{dateTime(event.at)} · {ORDER_STATUS_LABELS[event.status]}{event.note ? ` · ${event.note}` : ''}</li>)}</ul>
      </div>
    </div>
    {printing && <PackingSlips orders={[order]} onDone={donePrinting} />}
  </>;
}

// ------------------------------------------------------------ customers

type CustomerRow = Customer & { isAdmin: boolean; orderCount: number; spent: number; lastOrderAt?: string };

function Customers({ openOrder }: { openOrder: (number: string) => void }) {
  const { data, error, reload } = useAdminData<{ customers: CustomerRow[] }>('/api/admin/customers');
  const [query, setQuery] = useState('');
  const [openEmail, setOpenEmail] = useState<string | null>(null);
  if (openEmail) return <CustomerDetail email={openEmail} onBack={() => setOpenEmail(null)} onDeleted={() => { setOpenEmail(null); reload(); }} openOrder={openOrder} />;
  if (!data) return <><Head title="Customers" /><Loading error={error} /></>;
  const rows = data.customers.filter((customer) => `${customer.email} ${customer.name || ''}`.toLowerCase().includes(query.toLowerCase()));
  return <>
    <Head title="Customers" />
    <p className="admin-muted">Anyone who has ordered or signed in. Guest orders are matched by email. Open a customer to see their orders and messages, add a note, or delete their data.</p>
    <div className="admin-filters"><input type="search" placeholder="Search name or email" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search customers" /></div>
    <div className="admin-table-wrap"><table className="admin-table">
      <thead><tr><th>Customer</th><th>Orders</th><th>Spent</th><th>Last order</th><th>Last signed in</th><th>Joined</th></tr></thead>
      <tbody>{rows.map((customer) => <tr key={customer.email} onClick={() => setOpenEmail(customer.email)} tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter') setOpenEmail(customer.email); }}>
        <td>{customer.name || '—'}{customer.isAdmin && <span className="admin-badge">admin</span>}{customer.adminNote && <span className="admin-badge" title={customer.adminNote}>note</span>}<br /><small>{customer.email}</small></td>
        <td>{customer.orderCount}</td><td>{money(customer.spent)}</td><td>{date(customer.lastOrderAt)}</td><td>{date(customer.lastSignInAt)}</td><td>{date(customer.createdAt)}</td>
      </tr>)}</tbody>
    </table></div>
  </>;
}

function CustomerDetail({ email, onBack, onDeleted, openOrder }: { email: string; onBack: () => void; onDeleted: () => void; openOrder: (number: string) => void }) {
  const { data, error, setData } = useAdminData<{ customer: Customer; isAdmin: boolean; deleted?: boolean; orders: Order[]; messages: Message[] }>(`/api/admin/customer?email=${encodeURIComponent(email)}`);
  const [note, setNote] = useState<string | null>(null);
  const [noteState, setNoteState] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [deleteState, setDeleteState] = useState('');
  if (!data) return <><button type="button" className="admin-back" onClick={onBack}>← All customers</button><Head title={email} /><Loading error={error} /></>;
  const { customer, orders, messages } = data;
  const spent = orders.filter((order) => !order.practice && ['paid', 'in-production', 'shipped', 'delivered'].includes(order.status)).reduce((sum, order) => sum + order.total - (order.refunded || 0), 0);
  const a = customer.address;

  async function saveNote() {
    setNoteState('Saving…');
    const result = await api<{ customer: Customer }>('/api/admin/customer/note', { body: { email, note: note ?? '' } });
    if (!result.ok) { setNoteState(result.error); return; }
    setData({ ...data!, customer: result.data.customer });
    setNote(null);
    setNoteState('Saved.');
  }
  async function remove() {
    setDeleteState('Deleting…');
    const result = await api<{ messages: number; orders: number; emails: number; sessions: number }>('/api/admin/customer/delete', { body: { email, confirm: confirmText } });
    if (!result.ok) { setDeleteState(result.error); return; }
    window.alert(`Deleted ${email}’s account, ${result.data.messages} message(s) and ${result.data.emails} email record(s), and signed them out. ${result.data.orders} order(s) kept as tax records, without phone number or design files.`);
    onDeleted();
  }

  return <>
    <button type="button" className="admin-back" onClick={onBack}>← All customers</button>
    <Head title={customer.name || email}>{data.isAdmin && <span className="admin-badge">admin</span>}</Head>
    <div className="admin-detail">
      <div>
        <h2>Orders ({orders.length})</h2>
        {orders.length ? <OrderTable orders={orders} onOpen={(order) => openOrder(order.number)} /> : <p className="admin-muted">No orders.</p>}
        <h2>Messages ({messages.length})</h2>
        {messages.length ? <ul className="admin-history">{messages.map((message) => <li key={message.id}>{dateTime(message.createdAt)} · {MESSAGE_TOPICS[message.topic]} · {message.status}{message.replies?.length ? ` · ${message.replies.length} repl${message.replies.length === 1 ? 'y' : 'ies'}` : ''}<br /><small>{message.message.slice(0, 160)}</small></li>)}</ul> : <p className="admin-muted">No messages.</p>}
      </div>
      <div className="admin-panel">
        <h2>Details</h2>
        <p><a href={`mailto:${email}`}>{email}</a><br />Joined {date(customer.createdAt)}<br />Last signed in {date(customer.lastSignInAt)}<br />Spent {money(spent)}{orders.some((order) => order.practice) ? ' (practice excluded)' : ''}</p>
        {a?.line1 && <p>{a.firstName} {a.lastName}<br />{a.line1}{a.line2 && <><br />{a.line2}</>}<br />{[a.city, a.region, a.postcode].filter(Boolean).join(', ')}<br />{a.country}{a.phone && <><br />{a.phone}</>}</p>}
        <label className="admin-field"><span>Private note (only admins see this)</span><textarea rows={3} value={note ?? customer.adminNote ?? ''} onChange={(event) => setNote(event.target.value)} placeholder="e.g. Prefers USPS. Wholesale enquiry in March." /></label>
        {note !== null && <button type="button" className="admin-primary small" onClick={() => void saveNote()}>Save note</button>}
        {noteState && <p className="admin-muted" role="status">{noteState}</p>}
        <h2>Privacy</h2>
        {data.deleted ? <p className="admin-muted">This customer’s data was deleted at their request. Only their orders remain, as tax records.</p> : !deleting ? <button type="button" className="admin-secondary danger" onClick={() => setDeleting(true)} disabled={data.isAdmin}>Delete this customer’s data…</button> : <div className="admin-confirm">
          <p>When a customer asks: removes their account, saved address, messages, email records and sign-ins. Their orders stay as tax records (name, address, items, amounts) with the phone number and design files removed. This can’t be undone.</p>
          <label className="admin-field"><span>Type {email} to confirm</span><input value={confirmText} onChange={(event) => setConfirmText(event.target.value)} autoComplete="off" /></label>
          <button type="button" className="admin-primary small danger" disabled={confirmText.trim().toLowerCase() !== email} onClick={() => void remove()}>Delete their data</button>
          <button type="button" className="admin-secondary" onClick={() => { setDeleting(false); setConfirmText(''); }}>Cancel</button>
          {deleteState && <p className="admin-muted" role="status">{deleteState}</p>}
        </div>}
        {data.isAdmin && <p className="admin-muted">Admin accounts can’t be deleted here.</p>}
      </div>
    </div>
  </>;
}

// ------------------------------------------------------------ products

type ProductRow = { id: string; name: string; category: string; stage: string; status: ProductStatus; price?: number; stock?: number; optionStock?: OptionStock };
type StockMode = 'made' | 'count' | 'option';
type ProductDraft = { status: ProductStatus; price: string; mode: StockMode; stock: string; option: string; counts: Record<string, string> };

// Options a product's stock can be counted by: ones with fixed values the customer picks.
const stockOptions = (id: string) => { const names = stockOptionNames(id); return (products.find((item) => item.id === id)?.details?.options || []).filter((option) => names.includes(option.name)); };

function Products() {
  const { data, error, setData } = useAdminData<{ products: ProductRow[] }>('/api/admin/products');
  const [drafts, setDrafts] = useState<Record<string, ProductDraft>>({});
  const [messages, setMessages] = useState<Record<string, string>>({});
  if (!data) return <><Head title="Products" /><Loading error={error} /></>;

  const draftFor = (row: ProductRow): ProductDraft => drafts[row.id] || {
    status: row.status, price: row.price ? (row.price / 100).toFixed(2) : '',
    mode: row.optionStock ? 'option' : typeof row.stock === 'number' ? 'count' : 'made',
    stock: typeof row.stock === 'number' ? String(row.stock) : '',
    option: row.optionStock?.option || stockOptions(row.id)[0]?.name || '',
    counts: Object.fromEntries(Object.entries(row.optionStock?.counts || {}).map(([value, n]) => [value, String(n)])),
  };
  const change = (row: ProductRow, patch: Partial<ProductDraft>) => setDrafts({ ...drafts, [row.id]: { ...draftFor(row), ...patch } });

  async function save(row: ProductRow) {
    const draft = draftFor(row);
    const price = draft.price ? Math.round(Number(draft.price) * 100) : undefined;
    const body = {
      status: draft.status, price,
      stock: draft.mode === 'count' ? Number(draft.stock || 0) : null,
      optionStock: draft.mode === 'option' ? { option: draft.option, counts: Object.fromEntries(Object.entries(draft.counts).map(([value, n]) => [value, Number(n || 0)])) } : null,
    };
    const result = await api<{ product: ProductRow }>(`/api/admin/products/${row.id}`, { method: 'PATCH', body });
    if (!result.ok) { setMessages({ ...messages, [row.id]: result.error }); return; }
    setData({ products: data!.products.map((item) => item.id === row.id ? { ...item, stock: undefined, optionStock: undefined, ...result.data.product } : item) });
    setDrafts(({ [row.id]: _done, ...rest }) => rest);
    setMessages({ ...messages, [row.id]: 'Saved' });
    void refreshProductSettings();
  }

  return <>
    <Head title="Products" />
    <p className="admin-muted"><strong>Available</strong>: shows in the shop and can be bought. <strong>Coming soon</strong>: shows, can’t be bought yet. <strong>Hidden</strong>: not shown. Prices are test prices until launch.</p>
    <p className="admin-muted"><strong>Stock</strong>: <em>Made to order</em> has no limit (print on demand). <em>Count</em> is how many are left: it goes down when an order is paid and back up when one is cancelled or fully refunded, the shop shows “Only 3 left” and “Sold out”, and checkout refuses more than there is. <em>By option</em> keeps a count for each value of one option, such as each colour. Gift sets take from their items’ stock. Product descriptions, options and photos are edited in <code>content/shop-catalog.ts</code>.</p>
    <div className="admin-table-wrap"><table className="admin-table admin-products">
      <thead><tr><th>Product</th><th>In the shop</th><th>Price (USD)</th><th>Stock</th><th /></tr></thead>
      <tbody>{data.products.map((row) => {
        const draft = draftFor(row);
        const changed = Boolean(drafts[row.id]);
        const options = stockOptions(row.id);
        const optionValues = options.find((option) => option.name === draft.option)?.values || [];
        const lowest = row.optionStock ? Math.min(...Object.values(row.optionStock.counts)) : row.stock;
        return <tr key={row.id} className="static">
          <td><a href={`/shop/${row.id}`} target="_blank" rel="noopener noreferrer">{row.name}</a><br /><small>{row.category} · {row.stage}</small></td>
          <td><select value={draft.status} onChange={(event) => change(row, { status: event.target.value as ProductStatus })} aria-label={`${row.name} status`}>
            <option value="available">Available</option><option value="coming-soon">Coming soon</option><option value="hidden">Hidden</option>
          </select></td>
          <td>{row.id === 'gift-set' ? <small className="admin-muted">Sum of its items</small> : <input className="admin-price" inputMode="decimal" value={draft.price} onChange={(event) => change(row, { price: event.target.value })} aria-label={`${row.name} price`} />}</td>
          <td className="admin-stock">{row.id === 'gift-set' ? <small className="admin-muted">Uses its items’ stock</small> : <>
            <select value={draft.mode} onChange={(event) => change(row, { mode: event.target.value as StockMode })} aria-label={`${row.name} stock`}>
              <option value="made">Made to order</option><option value="count">Count</option>{options.length > 0 && <option value="option">By option</option>}
            </select>
            {draft.mode === 'count' && <input className="admin-price" inputMode="numeric" value={draft.stock} onChange={(event) => change(row, { stock: event.target.value.replace(/\D/g, '') })} aria-label={`${row.name} stock count`} placeholder="0" />}
            {draft.mode === 'option' && <div className="admin-option-stock">
              {options.length > 1 && <select value={draft.option} onChange={(event) => change(row, { option: event.target.value, counts: {} })} aria-label={`${row.name}: count stock by`}>{options.map((option) => <option key={option.name}>{option.name}</option>)}</select>}
              {optionValues.map((value) => <label key={value} className={!changed && Number(draft.counts[value] || 0) <= 3 ? 'low' : ''}><span>{value}</span><input inputMode="numeric" aria-label={`${row.name}, ${value}: stock`} value={draft.counts[value] ?? ''} placeholder="0" onChange={(event) => change(row, { counts: { ...draft.counts, [value]: event.target.value.replace(/\D/g, '') } })} /></label>)}
            </div>}
            {!changed && draft.mode === 'count' && <small className={`admin-stock-now ${typeof lowest === 'number' && lowest <= 3 ? 'low' : ''}`}>{typeof lowest === 'number' && lowest <= 0 ? 'Sold out' : typeof lowest === 'number' && lowest <= 3 ? 'Low' : 'In stock'}</small>}
          </>}</td>
          <td>{changed ? <><button type="button" className="admin-primary small" onClick={() => void save(row)}>Save</button> <button type="button" className="account-text-button" onClick={() => setDrafts(({ [row.id]: _undo, ...rest }) => rest)}>Undo</button></> : <small className="admin-muted">{messages[row.id] || ''}</small>}{changed && messages[row.id] && messages[row.id] !== 'Saved' && <small className="admin-error">{messages[row.id]}</small>}</td>
        </tr>;
      })}</tbody>
    </table></div>
  </>;
}

// ------------------------------------------------------------ inbox and feedback

function Inbox({ feedbackOnly, focus }: { feedbackOnly: boolean; focus?: string }) {
  const { data, error, setData, reload } = useAdminData<{ messages: Message[] }>('/api/admin/messages');
  const [topic, setTopic] = useState<MessageTopic | 'all'>('all');
  const [showClosed, setShowClosed] = useState(false);
  const [openId, setOpenId] = useState<string | null>(focus || null);
  const title = feedbackOnly ? 'Feedback' : 'Inbox';
  if (!data) return <><Head title={title} /><Loading error={error} /></>;

  const list = data.messages.filter((message) => (feedbackOnly ? message.topic === 'feedback' : topic === 'all' || message.topic === topic) && (showClosed || message.status !== 'closed' || message.id === openId));
  const replace = (message: Message) => setData({ messages: data!.messages.map((item) => item.id === message.id ? message : item) });
  async function update(message: Message, change: Partial<Message>) {
    const result = await api<{ message: Message }>(`/api/admin/messages/${message.id}`, { method: 'PATCH', body: change });
    if (result.ok) replace(result.data.message);
  }
  const rated = data.messages.filter((message) => message.topic === 'feedback' && message.rating);
  const average = rated.length ? rated.reduce((sum, message) => sum + (message.rating || 0), 0) / rated.length : 0;

  return <>
    <Head title={title}><button type="button" className="admin-secondary" onClick={reload}>Refresh</button></Head>
    {feedbackOnly
      ? <p className="admin-muted">From the feedback option on the Customer Support page.{rated.length ? ` Average rating ${average.toFixed(1)} of 5 from ${rated.length}.` : ''}</p>
      : <p className="admin-muted">Customer support, returns, product questions and advertising enquiries sent through the site. Replies are emailed to the customer and kept here and in their account.</p>}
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
          <span className="admin-badge">{message.replies?.length ? 'replied' : message.status}</span>
          <strong>{message.name || message.email}</strong>
          <span>{MESSAGE_TOPICS[message.topic]}{message.orderNumber ? ` · ${message.orderNumber}` : ''}{message.rating ? ` · ${'★'.repeat(message.rating)}` : ''}</span>
          <small>{dateTime(message.createdAt)}</small>
        </button>
        {isOpen && <div className="admin-message-body">
          <p className="admin-message-from">{message.email}</p>
          <p className="admin-message-text">{message.message}</p>
          {message.replies?.map((reply) => <div key={reply.at} className="admin-reply"><span>{reply.by} · {dateTime(reply.at)}{reply.emailed ? '' : ' · email preview only'}</span><p>{reply.text}</p></div>)}
          <ReplyBox message={message} onSent={replace} />
          <div className="admin-message-actions">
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

function ReplyBox({ message, onSent }: { message: Message; onSent: (message: Message) => void }) {
  const [text, setText] = useState('');
  const [state, setState] = useState('');
  async function send(close: boolean) {
    setState('Sending…');
    const result = await api<{ message: Message; emailed: 'sent' | 'preview' }>(`/api/admin/reply/${message.id}`, { body: { text, close } });
    if (!result.ok) { setState(result.error); return; }
    onSent(result.data.message);
    setText('');
    setState(result.data.emailed === 'sent' ? 'Reply emailed.' : 'Reply saved. No email service here, so it’s in Emails as a preview.');
  }
  return <div className="admin-reply-box">
    <label className="admin-field"><span>Reply to {message.name || message.email}</span><textarea rows={4} value={text} onChange={(event) => setText(event.target.value)} maxLength={6000} placeholder="Write your reply. It’s emailed to the customer and shows in their account." /></label>
    <div className="admin-message-actions">
      <button type="button" className="admin-primary small" disabled={text.trim().length < 2} onClick={() => void send(false)}>Send reply</button>
      <button type="button" className="admin-secondary" disabled={text.trim().length < 2} onClick={() => void send(true)}>Send and mark done</button>
    </div>
    {state && <p className="admin-muted" role="status">{state}</p>}
  </div>;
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

// ------------------------------------------------------------ emails and activity

const EMAIL_KINDS: Record<string, string> = {
  receipt: 'Order confirmation', reply: 'Reply', refund: 'Refund', 'admin-order': 'New order alert', 'admin-message': 'New message alert',
};
const emailKind = (kind: string) => EMAIL_KINDS[kind] || (kind.startsWith('status-') ? `Order ${ORDER_STATUS_LABELS[kind.slice(7) as OrderStatus]?.toLowerCase() || 'update'}` : kind);

function Emails() {
  const { data, error, reload } = useAdminData<{ emails: EmailRecord[]; preview: boolean }>('/api/admin/emails');
  const [openId, setOpenId] = useState<string | null>(null);
  if (!data) return <><Head title="Emails" /><Loading error={error} /></>;
  return <>
    <Head title="Emails"><button type="button" className="admin-secondary" onClick={reload}>Refresh</button></Head>
    <p className="admin-muted">{data.preview
      ? 'No email service is connected on this Mac, so nothing is really sent. Each email is kept here in full so you can check what customers and admins would get. Sign-in links aren’t listed.'
      : 'Every email the site has sent (sign-in links aren’t listed). Failed ones didn’t reach the email service: check System health.'}</p>
    {!data.emails.length && <p className="admin-muted">No emails yet.</p>}
    <ul className="admin-messages">{data.emails.map((email) => <li key={email.id} className={`status-${email.result === 'failed' ? 'new' : 'closed'}`}>
      <button type="button" className="admin-message-head" onClick={() => setOpenId(openId === email.id ? null : email.id)} aria-expanded={openId === email.id} disabled={!email.text}>
        <span className="admin-badge">{email.result}</span><strong>{email.subject}</strong><span>{emailKind(email.kind)} · to {email.to}</span><small>{dateTime(email.at)}</small>
      </button>
      {openId === email.id && email.text && <pre className="admin-email-text">{email.text}</pre>}
    </li>)}</ul>
  </>;
}

function Activity() {
  const { data, error, reload } = useAdminData<{ entries: AuditEntry[] }>('/api/admin/activity');
  if (!data) return <><Head title="Activity" /><Loading error={error} /></>;
  return <>
    <Head title="Activity"><button type="button" className="admin-secondary" onClick={reload}>Refresh</button></Head>
    <p className="admin-muted">Who changed what: order updates, refunds, replies, product and price changes, customer notes and deletions, and automatic cleanups. The latest 300.</p>
    {data.entries.length ? <div className="admin-table-wrap"><table className="admin-table">
      <thead><tr><th>When</th><th>Who</th><th>What</th><th>Which</th><th>Details</th></tr></thead>
      <tbody>{data.entries.map((entry) => <tr key={entry.id} className="static"><td>{dateTime(entry.at)}</td><td><small>{entry.by}</small></td><td>{entry.action}</td><td className="admin-mono">{entry.target}</td><td><small>{entry.detail}</small></td></tr>)}</tbody>
    </table></div> : <p className="admin-muted">Nothing yet.</p>}
  </>;
}

// ------------------------------------------------------------ system health

function Health() {
  const { data, error } = useAdminData<HealthInfo>('/api/admin/health');
  if (!data) return <><Head title="System health" /><Loading error={error} /></>;
  const checks: [boolean, string, string][] = [
    [!data.store.startsWith('Local') && data.store !== 'None', 'Database', data.store.startsWith('Local') ? `${data.store}. Fine for testing on this Mac; the live site needs a hosted database.` : data.store],
    [data.stripe === 'test' || data.stripe === 'live', 'Payments (Stripe)', { none: 'Not connected: checkout offers practice orders only. See docs/CHECKOUT.md.', test: 'Test mode: test cards only, no real money.', live: 'LIVE: real payments are on.', 'live-refused': 'A live key is set but live payments aren’t switched on (SJT_ALLOW_LIVE_PAYMENTS).' }[data.stripe]],
    [data.email, 'Email service', data.email ? 'Sign-in links, order confirmations, replies, refunds, shipping emails and admin alerts are sent.' : data.devLoginLinks ? 'Not set up. On this Mac, sign-in links show on the page and other emails are kept in Emails as previews.' : 'Not set up: customers can’t sign in or get order emails.'],
    [data.shopOpen, 'Shop open to customers', data.shopOpen ? 'Open (SJT_SHOP_OPEN=true): customers can sign in, order and send messages.' : 'Closed until launch: only admins can sign in, order or send messages. Set SJT_SHOP_OPEN=true to open it.'],
    [data.recipes !== 'None', 'Recipe editor', data.recipes === 'None' ? 'Not connected: recipes are edited as files in content/recipes. Set SJT_GITHUB_TOKEN and SJT_GITHUB_REPO to edit them here.' : data.recipes],
    [data.files !== 'None' && !data.files.startsWith('Local'), 'Design file storage', data.files === 'None' ? 'Not connected: designs with a customer’s own image can’t be saved. Bind an R2 bucket as SJT_UPLOADS.' : data.files.startsWith('Local') ? `${data.files}. Fine for testing; the live site needs Cloudflare R2.` : data.files],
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
