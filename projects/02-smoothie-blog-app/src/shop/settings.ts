// Which products are available, coming soon or hidden, and their prices, as set in admin.
// Until the server answers (or if it can't), the defaults from content/shop-pricing.ts apply.

import { useSyncExternalStore } from 'react';
import { checkGift, GIFT_SET_ID, settingFor, type GiftInput, type ProductSettings } from '../../content/shop-pricing';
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

type PricedItem = { productId: string; quantity: number; gift?: GiftInput };

// Why a bag line can't be bought right now, or undefined if it can.
export function bagLineProblem(item: PricedItem, current?: ProductSettings): string | undefined {
  if (settingFor(item.productId, current).status !== 'available') return 'No longer available. Please remove it to check out.';
  if (item.productId !== GIFT_SET_ID) return undefined;
  try { checkGift(item.gift, current); return undefined; } catch (error) { return (error as Error).message; }
}

// The line's price as shown in the bag. The server works it out again at checkout.
export function bagLinePrice(item: PricedItem, current?: ProductSettings) {
  if (item.productId !== GIFT_SET_ID) return (settingFor(item.productId, current).price || 0) * item.quantity;
  const each = (item.gift?.items || []).reduce((sum, id) => sum + (settingFor(id, current).price || 0), 0);
  return each * item.quantity;
}
