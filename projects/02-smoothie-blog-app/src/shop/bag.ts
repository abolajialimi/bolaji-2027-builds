// The shopping bag, kept on this device (localStorage) so it survives a reload.
// Nothing here leaves the browser until checkout sends the order to the payment server piece.

import { useSyncExternalStore } from 'react';
import { products } from '../../content/shop-catalog';
import { MAX_QUANTITY, type GiftInput } from '../../content/shop-pricing';
import type { DesignSpec } from '../studio/designSpec';

export type BagItem = {
  lineId: string;
  productId: string;
  choices: Record<string, string>;
  spec?: DesignSpec;        // the design, without the customer's own images
  usesOwnImages?: boolean;  // the customer's images stay in the tab…
  printFileId?: string;     // …but the finished design is uploaded for printing
  designNote?: string;      // short description, sent with the order
  thumb?: string;           // small picture of the design (data URL)
  gift?: GiftInput;         // a gift set: the items chosen and the card
  quantity: number;
};

const KEY = 'sjt-bag-v1';
const EVENT = 'sjt-bag-change';
let cache: BagItem[] | null = null;

function read(): BagItem[] {
  if (cache) return cache;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]') as BagItem[];
    cache = Array.isArray(raw) ? raw.filter((item) => item && products.some((product) => product.id === item.productId)) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(next: BagItem[]) {
  cache = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage full or blocked: the bag still works until the tab closes */ }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(callback: () => void) {
  const onStorage = (event: StorageEvent) => { if (event.key === KEY) { cache = null; callback(); } };
  window.addEventListener(EVENT, callback);
  window.addEventListener('storage', onStorage);
  return () => { window.removeEventListener(EVENT, callback); window.removeEventListener('storage', onStorage); };
}

export function useBag() {
  return useSyncExternalStore(subscribe, read, () => []);
}

export const bagCount = (items: BagItem[]) => items.reduce((sum, item) => sum + item.quantity, 0);

const sameChoices = (a: Record<string, string>, b: Record<string, string>) =>
  JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());

// Adds an item; the same product with the same choices and no design just goes up in quantity.
export function addToBag(item: Omit<BagItem, 'lineId'>): BagItem {
  const items = read();
  const match = !item.spec && !item.gift && items.find((line) => line.productId === item.productId && !line.spec && !line.gift && sameChoices(line.choices, item.choices));
  if (match) {
    const updated = { ...match, quantity: Math.min(MAX_QUANTITY, match.quantity + item.quantity) };
    write(items.map((line) => line.lineId === match.lineId ? updated : line));
    return updated;
  }
  const line = { ...item, lineId: Math.random().toString(36).slice(2, 10) };
  write([...items, line]);
  return line;
}

export function updateBagItem(lineId: string, change: Partial<BagItem>) {
  write(read().map((line) => line.lineId === lineId ? { ...line, ...change, lineId } : line));
}

export function removeFromBag(lineId: string) {
  write(read().filter((line) => line.lineId !== lineId));
}

export function clearBag() {
  write([]);
}

export function bagItem(lineId: string | null) {
  return lineId ? read().find((line) => line.lineId === lineId) : undefined;
}

// ---- Orders placed on this device, for the confirmation page ----

export type OrderStatus = 'paid' | 'processing' | 'practice' | 'failed';
export type PlacedOrder = {
  number: string;
  placedAt: string;
  status: OrderStatus;
  email: string;
  name: string;
  address: string[];
  shippingLabel: string;
  arrival: string;
  lines: { name: string; choices: Record<string, string>; quantity: number; lineTotal: number; thumb?: string; image?: string; gift?: GiftInput }[];
  subtotal: number;
  shipping: number;
  total: number;
};

const ORDERS_KEY = 'sjt-orders-v1';

export function savedOrders(): PlacedOrder[] {
  try { return JSON.parse(localStorage.getItem(ORDERS_KEY) || '[]') as PlacedOrder[]; } catch { return []; }
}

export function saveOrder(order: PlacedOrder) {
  const others = savedOrders().filter((item) => item.number !== order.number);
  try { localStorage.setItem(ORDERS_KEY, JSON.stringify([order, ...others].slice(0, 5))); } catch { /* the confirmation still shows from memory */ }
}

export function newOrderNumber() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return `SJT-${Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('')}`;
}
