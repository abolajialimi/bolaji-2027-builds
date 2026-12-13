// Order tools for admin: packing slips to print, a spreadsheet export, and refunds.

import { useEffect, useState } from 'react';
import { products } from '../../content/shop-catalog';
import { money } from '../../content/shop-pricing';
import { ORDER_STATUS_LABELS, type Order } from '../../server/types';
import { api } from '../serverApi';

const productName = (id: string) => products.find((item) => item.id === id)?.name || id;
const day = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

// Packing slips, one per page. Shown only when printing (see admin.css).
export function PackingSlips({ orders, onDone }: { orders: Order[]; onDone: () => void }) {
  useEffect(() => {
    const done = () => onDone();
    window.addEventListener('afterprint', done);
    const id = window.setTimeout(() => window.print(), 50);
    return () => { window.clearTimeout(id); window.removeEventListener('afterprint', done); };
  }, [onDone]);
  return <div className="admin-print" aria-hidden="true">{orders.map((order) => {
    const d = order.delivery;
    return <section key={order.number} className="packing-slip">
      <header><div><strong>SJT</strong><span>Smoothies, Juices &amp; Tea</span></div><div><span>PACKING SLIP</span><strong>{order.number}</strong><span>{day(order.createdAt)}</span></div></header>
      <div className="slip-columns">
        <div><h3>Ship to</h3><p>{d.firstName} {d.lastName}<br />{d.line1}{d.line2 && <><br />{d.line2}</>}<br />{[d.city, d.region, d.postcode].filter(Boolean).join(', ')}<br />{d.country}</p></div>
        <div><h3>Shipping</h3><p>{order.shippingLabel}<br />{order.arrival}</p>{order.tracking?.number && <><h3>Tracking</h3><p>{order.tracking.carrier} {order.tracking.number}</p></>}</div>
      </div>
      <table><thead><tr><th>✓</th><th>Qty</th><th>Item</th><th>Details</th></tr></thead><tbody>{order.lines.map((line, index) => <tr key={index}>
        <td className="slip-check">☐</td><td>{line.quantity}</td><td>{line.name}</td>
        <td>
          {Object.entries(line.choices).map(([name, value]) => <div key={name}>{name}: {value}</div>)}
          {line.designNote && <div>Design: {line.designNote}{line.printFileId ? ' (print file in admin)' : line.usesOwnImages ? ' (⚠ customer image missing)' : ''}</div>}
          {line.gift && <div className="slip-gift">Gift set: {line.gift.items.map(productName).join(', ')}<br /><strong>Card</strong> To: {line.gift.card.to || '—'} · From: {line.gift.card.from || '—'}<blockquote>{line.gift.card.message}</blockquote></div>}
        </td>
      </tr>)}</tbody></table>
      <footer>Thank you for ordering from SJT. Questions? Visit /help/contact with your order number.</footer>
    </section>;
  })}</div>;
}

// A CSV file for Excel, Numbers or Google Sheets, downloaded by the browser.
export function saveCsv(name: string, rows: unknown[][]) {
  // Cells starting with = + - @ could run as formulas in a spreadsheet, so they get a ' first.
  const cell = (value: unknown) => {
    let text = value === undefined || value === null ? '' : String(value);
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const csv = rows.map((row) => row.map(cell).join(',')).join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8' }));
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

// A spreadsheet of orders.
export function downloadCsv(orders: Order[]) {
  const dollars = (cents?: number) => cents ? (cents / 100).toFixed(2) : '0.00';
  const header = ['Order', 'Date', 'Status', 'Practice', 'Email', 'Name', 'Country', 'City', 'Items', 'Subtotal', 'Shipping', 'Total', 'Refunded', 'Shipping method', 'Carrier', 'Tracking'];
  const rows = orders.map((order) => [
    order.number, order.createdAt.slice(0, 10), ORDER_STATUS_LABELS[order.status], order.practice ? 'yes' : '', order.email,
    `${order.delivery.firstName} ${order.delivery.lastName}`, order.delivery.country, order.delivery.city,
    order.lines.map((line) => `${line.quantity}× ${line.name}`).join('; '),
    dollars(order.subtotal), dollars(order.shipping), dollars(order.total), dollars(order.refunded), order.shippingLabel,
    order.tracking?.carrier, order.tracking?.number,
  ]);
  saveCsv(`sjt-orders-${new Date().toISOString().slice(0, 10)}.csv`, [header, ...rows]);
}

// Refund part or all of an order through Stripe (practice orders: recorded only).
export function RefundPanel({ order, onDone }: { order: Order; onDone: (order: Order, message: string) => void }) {
  const remaining = order.total - (order.refunded || 0);
  const [amount, setAmount] = useState((remaining / 100).toFixed(2));
  const [reason, setReason] = useState('');
  const [cancel, setCancel] = useState(!['shipped', 'delivered'].includes(order.status));
  const [notify, setNotify] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [state, setState] = useState('');
  const cents = Math.round(Number(amount) * 100);
  const valid = cents >= 1 && cents <= remaining;
  const full = cents === remaining;
  if (remaining <= 0) return <p className="admin-muted">Fully refunded ({money(order.refunded || 0)}).</p>;

  async function refund() {
    setState('Refunding…');
    const result = await api<{ order: Order; notified: boolean }>(`/api/admin/refund/${order.number}`, { body: { amount: cents, cancel: full && cancel, notify, reason } });
    setConfirming(false);
    if (!result.ok) { setState(result.error); return; }
    setState('');
    onDone(result.data.order, `Refunded ${money(cents)}${order.practice ? ' (practice order: no money moved)' : ' through Stripe'}.${result.data.notified ? ' The customer was emailed.' : ''}`);
  }

  return <div className="admin-refund">
    <label className="admin-field"><span>Amount (USD, up to {money(remaining)})</span><input inputMode="decimal" value={amount} onChange={(event) => { setAmount(event.target.value); setConfirming(false); }} /></label>
    <label className="admin-field"><span>Reason (optional, shown to the customer)</span><input value={reason} maxLength={200} onChange={(event) => setReason(event.target.value)} placeholder="e.g. Arrived damaged" /></label>
    {full && !['shipped', 'delivered'].includes(order.status) && <label className="admin-check"><input type="checkbox" checked={cancel} onChange={(event) => setCancel(event.target.checked)} /> Also cancel the order (it hasn’t shipped)</label>}
    <label className="admin-check"><input type="checkbox" checked={notify} onChange={(event) => setNotify(event.target.checked)} /> Email the customer</label>
    {!confirming
      ? <button type="button" className="admin-secondary danger" disabled={!valid} onClick={() => setConfirming(true)}>Refund {valid ? money(cents) : ''}</button>
      : <div className="admin-confirm" role="alertdialog" aria-label="Confirm refund">
        <p>{order.practice ? `Record a ${money(cents)} refund on this practice order? No money moves.` : `Send ${money(cents)} back to the customer’s card through Stripe? This can’t be undone.`}</p>
        <button type="button" className="admin-primary small danger" onClick={() => void refund()}>Yes, refund {money(cents)}</button>
        <button type="button" className="admin-secondary" onClick={() => setConfirming(false)}>Not now</button>
      </div>}
    {state && <p className="admin-muted" role="status">{state}</p>}
  </div>;
}
