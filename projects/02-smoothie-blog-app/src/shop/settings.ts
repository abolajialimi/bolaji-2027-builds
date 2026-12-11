// Which products are available, coming soon or hidden, and their prices, as set in admin.
// Until the server answers (or if it can't), the defaults from content/shop-pricing.ts apply.

import { useSyncExternalStore } from 'react';
import { settingFor, type ProductSettings } from '../../content/shop-pricing';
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
