// Prices, shipping and order totals for the SJT shop. Used by the browser (to show prices)
// and by the payment server piece (server/checkout.ts), which works the total out again
// from this file so nobody can change a price in their browser.
//
// TEST PRICES: placeholders so checkout can be tried in Stripe test mode. Set real prices
// once samples and supplier costs are confirmed (see docs/IDEA.md for the tumbler costs).

import { products } from './shop-catalog';

export const CURRENCY = 'usd';
export const MAX_QUANTITY = 10;
export const MAX_LINES = 20;

// Price in cents, per product id.
export const TEST_PRICES: Record<string, number> = {
  cup: 4200,
  'insulated-cup': 3800,
  'plastic-cup': 2600,
  'cutting-board': 3600,
  mug: 2200,
  coasters: 2800,
  'recipe-book': 2400,
  tshirt: 3000,
  canvas: 5500,
  'infused-tea': 1600,
  'smoothie-set': 4500,
  chia: 1200,
  'recipe-cards': 2000,
  apron: 3400,
};

// Where orders can go for now. Add countries once the print partner confirms them.
export const SHIP_COUNTRIES = [
  { code: 'US', name: 'United States', region: 'State', postcode: 'ZIP code' },
  { code: 'CA', name: 'Canada', region: 'Province', postcode: 'Postal code' },
  { code: 'GB', name: 'United Kingdom', region: 'County (optional)', postcode: 'Postcode' },
  { code: 'NG', name: 'Nigeria', region: 'State', postcode: 'Postal code (optional)' },
  { code: 'GH', name: 'Ghana', region: 'Region', postcode: 'Digital address (optional)' },
] as const;
export type CountryCode = (typeof SHIP_COUNTRIES)[number]['code'];

export type ShippingMethod = 'standard' | 'express';
type Rate = { label: string; price: number; days: [number, number] };

// Days include about 3 business days to print each made-to-order item.
export const FREE_SHIPPING_OVER = 7500; // US standard shipping is free over $75
export function shippingRates(country: string): Partial<Record<ShippingMethod, Rate>> {
  if (country === 'US') {
    return {
      standard: { label: 'Standard', price: 695, days: [6, 10] },
      express: { label: 'Express', price: 1495, days: [4, 6] },
    };
  }
  return { standard: { label: 'International standard', price: 1495, days: [10, 20] } };
}

// What the admin can change per product: whether it shows and can be bought, and its price.
// Stored by the server; without a setting, a product with a test price is available.
export type ProductStatus = 'available' | 'coming-soon' | 'hidden';
export type ProductSetting = { status: ProductStatus; price?: number };
export type ProductSettings = Record<string, ProductSetting>;

export function settingFor(id: string, settings?: ProductSettings): ProductSetting {
  const saved = settings?.[id];
  const price = saved?.price ?? TEST_PRICES[id];
  return { status: saved?.status ?? (TEST_PRICES[id] ? 'available' : 'coming-soon'), price };
}

export type OrderLineInput = { productId: string; choices: Record<string, string>; quantity: number };
export type PricedLine = OrderLineInput & { name: string; unitPrice: number; lineTotal: number };
export type PricedOrder = { lines: PricedLine[]; subtotal: number; shipping: number; total: number; method: ShippingMethod; country: string };

// Works the order out from the catalog. Throws a readable message if anything doesn't fit.
export function priceOrder(input: OrderLineInput[], country: string, method: ShippingMethod, settings?: ProductSettings): PricedOrder {
  if (!Array.isArray(input) || !input.length) throw new Error('Your bag is empty.');
  if (input.length > MAX_LINES) throw new Error(`Up to ${MAX_LINES} different items per order.`);
  if (!SHIP_COUNTRIES.some((item) => item.code === country)) throw new Error('We can’t ship to that country yet.');
  const lines = input.map((line): PricedLine => {
    const product = products.find((item) => item.id === line.productId && item.details);
    const setting = settingFor(line.productId, settings);
    const unitPrice = setting.price;
    if (!product?.details || !unitPrice || setting.status !== 'available') throw new Error(`${product?.name || 'Something in your bag'} isn’t available right now. Please remove it from your bag.`);
    const quantity = Math.floor(Number(line.quantity));
    if (!(quantity >= 1 && quantity <= MAX_QUANTITY)) throw new Error(`Quantity must be 1 to ${MAX_QUANTITY}.`);
    const choices: Record<string, string> = {};
    for (const [name, value] of Object.entries(line.choices || {})) {
      const option = product.details.options.find((item) => item.name === name);
      if (!option || typeof value !== 'string') continue;
      if (option.text ? value.length <= option.text.maxLength : option.values.includes(value)) choices[name] = value;
      else throw new Error(`“${value}” isn’t a choice for ${name}.`);
    }
    return { productId: product.id, choices, quantity, name: product.name, unitPrice, lineTotal: unitPrice * quantity };
  });
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const rate = shippingRates(country)[method];
  if (!rate) throw new Error('That delivery option isn’t available for this country.');
  const shipping = method === 'standard' && country === 'US' && subtotal >= FREE_SHIPPING_OVER ? 0 : rate.price;
  return { lines, subtotal, shipping, total: subtotal + shipping, method, country };
}

export function money(cents: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
}

// "Arrives Dec 22 – Jan 2", counting business days from today.
export function arrivalText(days: [number, number], from = new Date()) {
  const add = (count: number) => {
    const date = new Date(from);
    let left = count;
    while (left > 0) {
      date.setDate(date.getDate() + 1);
      if (date.getDay() !== 0 && date.getDay() !== 6) left -= 1;
    }
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };
  return `Arrives ${add(days[0])} – ${add(days[1])}`;
}
