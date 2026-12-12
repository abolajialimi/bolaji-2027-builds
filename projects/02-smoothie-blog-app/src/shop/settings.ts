// Which products are available, coming soon or hidden, and their prices, as set in admin.
// Until the server answers (or if it can't), the defaults from content/shop-pricing.ts apply.

import { useSyncExternalStore } from 'react';
import { checkGift, GIFT_SET_ID, settingFor, stockLeft, stockNeeds, type GiftInput, type ProductSettings } from '../../content/shop-pricing';
import { api } from '../serverApi';

let settings: ProductSettings | undefined;
const listeners = new Set<() => void>();
let started = false;

export function refreshProductSettings() {
  started = true;
  return api<{ products: ProductSettings }>('/api/shop/products').then((result) => {
    if (result.ok) settings = result.data.products;
    listeners.forEach((listener) => listener());
  });
}

export function useProductSettings() {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    if (!started) void refreshProductSettings();
    return () => listeners.delete(listener);
  }, () => settings);
}

export const productSetting = (id: string, current?: ProductSettings) => settingFor(id, current);

type PricedItem = { productId: string; quantity: number; gift?: GiftInput; choices?: Record<string, string> };

// Why a bag line can't be bought right now, or undefined if it can. With the whole bag, it
// also checks stock: lines of the same product (and colour) share what's left.
export function bagLineProblem(item: PricedItem, current?: ProductSettings, bag?: PricedItem[]): string | undefined {
  if (settingFor(item.productId, current).status !== 'available') return 'No longer available. Please remove it to check out.';
  if (item.productId === GIFT_SET_ID) {
    try { checkGift(item.gift, current); } catch (error) { return (error as Error).message; }
  }
  if (!bag) return undefined;
  const all = stockNeeds(bag.map((line) => ({ ...line, choices: line.choices || {} })), current);
  for (const [key, need] of stockNeeds([{ ...item, choices: item.choices || {} }], current)) {
    const option = settingFor(need.productId, current).optionStock?.option;
    const left = stockLeft(need.productId, option && need.value !== undefined ? { [option]: need.value } : undefined, current);
    const wanted = all.get(key)?.quantity || 0;
    if (left === undefined || wanted <= left) continue;
    const what = need.productId === item.productId ? '' : ` (gift set item)`;
    return left === 0 ? `Sold out${need.value ? ` in ${need.value}` : ''}${what}. Please remove it to check out.` : `Only ${left} left${need.value ? ` in ${need.value}` : ''}${what}. Please lower the quantity.`;
  }
  return undefined;
}

// The line's price as shown in the bag. The server works it out again at checkout.
export function bagLinePrice(item: PricedItem, current?: ProductSettings) {
  if (item.productId !== GIFT_SET_ID) return (settingFor(item.productId, current).price || 0) * item.quantity;
  const each = (item.gift?.items || []).reduce((sum, id) => sum + (settingFor(id, current).price || 0), 0);
  return each * item.quantity;
}
