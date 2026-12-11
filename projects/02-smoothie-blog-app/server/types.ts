// Records the SJT server keeps: orders, customers, messages and page-view counts.
// Shared by the server code and the account and admin pages.

import type { GiftInput, ShippingMethod } from '../content/shop-pricing';

export type Delivery = {
  email: string; phone?: string; firstName: string; lastName: string;
  country: string; line1: string; line2?: string; city: string; region?: string; postcode?: string;
};

export type OrderStatus = 'awaiting-payment' | 'paid' | 'in-production' | 'shipped' | 'delivered' | 'cancelled' | 'refunded' | 'practice';

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  'awaiting-payment': 'Awaiting payment',
  paid: 'Paid',
  'in-production': 'Being made',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
  practice: 'Practice order',
};

export type OrderLine = {
  productId: string; name: string; choices: Record<string, string>; quantity: number; unitPrice: number; lineTotal: number;
  designNote?: string; spec?: unknown; thumb?: string; usesOwnImages?: boolean;
  gift?: GiftInput; // a gift set: the items chosen and the card
};

export type OrderEvent = { at: string; status: OrderStatus; note?: string };

export type Order = {
  number: string;
  createdAt: string;
  updatedAt: string;
  status: OrderStatus;
  email: string;
  delivery: Delivery;
  method: ShippingMethod;
  shippingLabel: string;
  arrival: string;
  lines: OrderLine[];
  subtotal: number;
  shipping: number;
  total: number;
  currency: string;
  paymentId?: string;
  testMode?: boolean;
  practice?: boolean; // placed before payments were connected; nothing was charged
  tracking?: { carrier: string; number: string; url?: string };
  events: OrderEvent[];
  adminNote?: string;
};

// What a customer may see of an order (no payment ids or admin notes).
export type PublicOrder = Omit<Order, 'paymentId' | 'adminNote'>;
export const publicOrder = ({ paymentId: _p, adminNote: _a, ...order }: Order): PublicOrder => order;

export type Customer = {
  email: string;
  name?: string;
  createdAt: string;
  lastSignInAt?: string;
  address?: Partial<Delivery>;
};

export type MessageTopic = 'order' | 'return' | 'product' | 'feedback' | 'advertising' | 'other';
export const MESSAGE_TOPICS: Record<MessageTopic, string> = {
  order: 'Question about an order',
  return: 'Return or exchange',
  product: 'Question about a product',
  feedback: 'Feedback about SJT',
  advertising: 'Advertising or partnership',
  other: 'Something else',
};

export type Message = {
  id: string;
  createdAt: string;
  topic: MessageTopic;
  name: string;
  email: string;
  orderNumber?: string;
  message: string;
  rating?: number;
  status: 'new' | 'open' | 'closed';
  adminNote?: string;
};

// Page views per day: which page and which site sent the visitor. Nothing about the visitor.
export type TrafficDay = { date: string; total: number; views: Record<string, number>; refs: Record<string, number> };

export type Session = { email: string; createdAt: string; expiresAt: string };
export type LoginToken = { email: string; createdAt: string; expiresAt: string; next: string };

// Where the server keeps records. On your Mac: a JSON file (server/store-file.ts).
// Before going live this needs a hosted database (see docs/ACCOUNTS-AND-ADMIN.md).
export interface Store {
  kind: string;
  get<T>(collection: string, id: string): Promise<T | undefined>;
  put<T>(collection: string, id: string, value: T): Promise<void>;
  remove(collection: string, id: string): Promise<void>;
  list<T>(collection: string): Promise<T[]>;
}
