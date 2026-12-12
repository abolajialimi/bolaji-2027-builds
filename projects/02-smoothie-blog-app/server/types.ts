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
  printFileId?: string; // the finished design at print size, when it uses the customer's own images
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
  refunds?: Refund[];
  refunded?: number;      // cents refunded so far
  receiptSentAt?: string; // order confirmation emailed
  customerDeleted?: string; // the customer asked for their data to be deleted: kept only as a tax record
  stockTaken?: boolean;     // taken from stock when paid…
  stockReturned?: boolean;  // …and put back when cancelled or fully refunded
};

export type Refund = { at: string; amount: number; stripeId?: string; by: string; reason?: string };

// What a customer may see of an order (no payment ids or admin notes).
export type PublicOrder = Omit<Order, 'paymentId' | 'adminNote' | 'refunds'> & { refunds?: { at: string; amount: number }[] };
export const publicOrder = ({ paymentId: _p, adminNote: _a, refunds, ...order }: Order): PublicOrder => ({
  ...order, ...(refunds?.length ? { refunds: refunds.map(({ at, amount }) => ({ at, amount })) } : {}),
});

export type Customer = {
  email: string;
  name?: string;
  createdAt: string;
  lastSignInAt?: string;
  address?: Partial<Delivery>;
  adminNote?: string; // admins only, never sent to the customer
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
  replies?: Reply[];
};

// A reply sent from admin. The customer sees it in their account and gets it by email.
export type Reply = { at: string; by: string; text: string; emailed: boolean };
export type PublicMessage = Omit<Message, 'adminNote' | 'replies'> & { replies?: { at: string; text: string }[] };
export const publicMessage = ({ adminNote: _a, replies, ...message }: Message): PublicMessage => ({
  ...message, ...(replies?.length ? { replies: replies.map(({ at, text }) => ({ at, text })) } : {}),
});

// Every email SJT sends, for the admin's records. On the dev server, where nothing is really
// sent, the full text is kept too so it can be read in admin (Emails).
export type EmailRecord = { id: string; at: string; to: string; subject: string; kind: string; result: 'sent' | 'preview' | 'failed'; text?: string };

// Who changed what in admin.
export type AuditEntry = { id: string; at: string; by: string; action: string; target: string; detail?: string };

// A file a customer sent with their order (their design at print size).
export type UploadRecord = { id: string; createdAt: string; type: string; bytes: number; orderNumber?: string };

// Page views per day: which page and which site sent the visitor. Nothing about the visitor.
export type TrafficDay = { date: string; total: number; views: Record<string, number>; refs: Record<string, number> };

export type Session = { email: string; createdAt: string; expiresAt: string };
export type LoginToken = { email: string; createdAt: string; expiresAt: string; next: string };

// Where uploaded files live. On your Mac: .data/uploads/. On Cloudflare: an R2 bucket.
export interface FileStore {
  kind: string;
  put(id: string, data: Uint8Array, type: string): Promise<void>;
  get(id: string): Promise<{ data: Uint8Array; type: string } | undefined>;
  remove(id: string): Promise<void>;
}

// Where the server keeps records. On your Mac: a JSON file (server/store-file.ts).
// Before going live this needs a hosted database (see docs/ACCOUNTS-AND-ADMIN.md).
export interface Store {
  kind: string;
  get<T>(collection: string, id: string): Promise<T | undefined>;
  put<T>(collection: string, id: string, value: T): Promise<void>;
  remove(collection: string, id: string): Promise<void>;
  list<T>(collection: string): Promise<T[]>;
  entries<T>(collection: string): Promise<[string, T][]>; // with each record's key
  // Reads one record, changes it and saves it, as one step: if another request saved it in
  // between, it reads again and retries, so no change is lost. change returns the new record,
  // or undefined to leave it as it is. Resolves to the saved record, or undefined if unchanged.
  update<T>(collection: string, id: string, change: (current: T | undefined) => T | undefined): Promise<T | undefined>;
}

// Where recipe files are read and saved by admin's recipe editor: the content/recipes folder
// on this Mac (npm run dev), or the GitHub repository on the live site.
export type RecipeFile = { file: string; source: string; sha?: string };
export class RecipeConflict extends Error {}
export type RecipeSource = {
  kind: string;          // shown in admin, e.g. "This Mac's files" or "GitHub (owner/repo, main)"
  live: boolean;         // true when saving changes the live site (after it rebuilds)
  list(): Promise<RecipeFile[]>;
  get(file: string): Promise<RecipeFile | undefined>;
  // create: refuse if the file exists. sha: the version that was opened (GitHub refuses an
  // older one, so two people editing can't overwrite each other). Throws RecipeConflict.
  put(file: string, source: string, options: { sha?: string; create: boolean; message: string }): Promise<{ sha?: string }>;
};
