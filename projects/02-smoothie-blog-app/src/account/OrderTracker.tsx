// One order with its progress: Ordered → Being made → Shipped → Delivered.
// Used on the order status page, in the customer's account and in admin.

import type { ReactNode } from 'react';
import { money } from '../../content/shop-pricing';
import { ORDER_STATUS_LABELS, type PublicOrder } from '../../server/types';
import { GiftSummary, giftThumb } from '../shop/giftSummary';

const STEPS = [
  { status: 'paid', label: 'Ordered' },
  { status: 'in-production', label: 'Being made' },
  { status: 'shipped', label: 'Shipped' },
  { status: 'delivered', label: 'Delivered' },
] as const;

const dateText = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export function OrderTracker({ order, children }: { order: PublicOrder; children?: ReactNode }) {
  const reached = STEPS.findIndex((step) => step.status === order.status);
  const stopped = order.status === 'cancelled' || order.status === 'refunded';
  const when = (status: string) => order.events.filter((event) => event.status === status).slice(-1)[0]?.at;

  return <article className="order-tracker">
    <header>
      <div>
        <span className="order-tracker-number">ORDER {order.number}</span>
        <strong>{stopped ? ORDER_STATUS_LABELS[order.status] : order.status === 'delivered' ? 'Delivered' : order.status === 'shipped' ? 'On its way' : order.status === 'awaiting-payment' ? 'Awaiting payment' : 'Being prepared'}</strong>
        <span>Placed {dateText(order.createdAt)} · {money(order.total)}{order.practice ? ' · practice order, nothing charged' : ''}{order.refunded ? ` · ${money(order.refunded)} refunded` : ''}</span>
      </div>
    </header>

    {!stopped && <ol className="order-steps" aria-label="Order progress">
      {STEPS.map((step, index) => {
        const done = index <= reached;
        const at = when(step.status) || (index === 0 ? order.createdAt : undefined);
        return <li key={step.status} className={done ? 'done' : ''} aria-current={index === reached ? 'step' : undefined}>
          <span className="order-step-dot" aria-hidden="true">{done ? '✓' : ''}</span>
          <span>{step.label}</span>
          {done && at && <small>{dateText(at)}</small>}
        </li>;
      })}
    </ol>}

    {order.tracking?.number && <p className="order-tracking">Tracking: {order.tracking.carrier} {order.tracking.url
      ? <a href={order.tracking.url} target="_blank" rel="noopener noreferrer">{order.tracking.number}</a>
      : order.tracking.number}</p>}
    {!stopped && order.status !== 'delivered' && <p className="order-arrival">{order.shippingLabel} · {order.arrival.replace('Arrives', 'Expected')}</p>}

    <ul className="order-tracker-lines">
      {order.lines.map((line, index) => <li key={index}>
        {line.thumb || line.gift ? <img src={line.thumb || giftThumb(line.gift!)} alt="" /> : <span className="bag-thumb-blank" aria-hidden="true" />}
        <div>
          <strong>{line.name}</strong>
          {Object.entries(line.choices).map(([name, value]) => <span key={name}>{name}: {value}</span>)}
          {line.designNote && <span>Design: {line.designNote}</span>}
          {line.gift && <GiftSummary gift={line.gift} />}
          <span>Qty {line.quantity} · {money(line.lineTotal)}</span>
        </div>
      </li>)}
    </ul>
    <p className="order-tracker-address">Delivering to {order.delivery.firstName} {order.delivery.lastName}, {[order.delivery.line1, order.delivery.city, order.delivery.postcode].filter(Boolean).join(', ')}</p>
    {children}
  </article>;
}
