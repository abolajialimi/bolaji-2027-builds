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
  'phone-case': 2800,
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

// What the admin can change per product: whether it shows and can be bought, its price, and
// its stock. Stored by the server; without a setting, a product with a test price is available
// and made to order (no stock limit).
export type ProductStatus = 'available' | 'coming-soon' | 'hidden';
// stock: how many are left, or undefined for made to order. optionStock: counts kept per value
// of one option the customer picks (for example each Colour); then `stock` is not used.
export type OptionStock = { option: string; counts: Record<string, number> };
export type ProductSetting = { status: ProductStatus; price?: number; stock?: number; optionStock?: OptionStock };
export type ProductSettings = Record<string, ProductSetting>;

export function settingFor(id: string, settings?: ProductSettings): ProductSetting {
  const saved = settings?.[id];
  // The gift set has no price of its own: it costs what its items cost.
  if (id === GIFT_SET_ID) return { status: saved?.status ?? 'available' };
  const price = saved?.price ?? TEST_PRICES[id];
  return {
    status: saved?.status ?? (TEST_PRICES[id] ? 'available' : 'coming-soon'), price,
    ...(typeof saved?.stock === 'number' ? { stock: saved.stock } : {}),
    ...(saved?.optionStock ? { optionStock: saved.optionStock } : {}),
  };
}

// ---------------------------------------------------------------- stock

// Options stock can be counted by: ones the customer picks from a list on the product page.
// (Products with the design studio have no fixed Design choice, so not that one.)
export function stockOptionNames(productId: string) {
  const details = products.find((item) => item.id === productId)?.details;
  return (details?.options || []).filter((option) => !option.text && option.values.length > 1 && option.values.length <= 30 && !(details?.preview && option.name === 'Design')).map((option) => option.name);
}

// Which stock count a line uses: the product's, or one option value's. A product counted per
// option but with no value chosen (in a gift set, say) gets the key `<id>:?`, which has no stock.
export function stockKey(productId: string, choices: Record<string, string> | undefined, settings?: ProductSettings) {
  const per = settingFor(productId, settings).optionStock;
  const value = per ? choices?.[per.option] : undefined;
  if (!per) return { key: productId, productId };
  return value !== undefined && value in per.counts ? { key: `${productId}:${value}`, productId, value } : { key: `${productId}:?`, productId, value: '?' };
}

// How many are left for these choices, or undefined when there's no limit (made to order).
export function stockLeft(productId: string, choices: Record<string, string> | undefined, settings?: ProductSettings): number | undefined {
  const setting = settingFor(productId, settings);
  const { value } = stockKey(productId, choices, settings);
  if (setting.optionStock) return value !== undefined && value in setting.optionStock.counts ? Math.max(0, setting.optionStock.counts[value]) : 0;
  return typeof setting.stock === 'number' ? Math.max(0, setting.stock) : undefined;
}

// True when nothing at all is left (every option value too).
export function soldOut(productId: string, settings?: ProductSettings) {
  const setting = settingFor(productId, settings);
  if (setting.optionStock) return Object.values(setting.optionStock.counts).every((count) => count <= 0);
  return typeof setting.stock === 'number' && setting.stock <= 0;
}

// What an order takes from stock, per stock count. Gift set items count too, using the set's
// own choices (for example its Design).
export function stockNeeds(lines: OrderLineInput[], settings?: ProductSettings) {
  const needs = new Map<string, { productId: string; value?: string; quantity: number; inGift?: boolean }>();
  const add = (productId: string, choices: Record<string, string> | undefined, quantity: number, inGift = false) => {
    const { key, value } = stockKey(productId, choices, settings);
    const entry = needs.get(key) || { productId, value, quantity: 0 };
    entry.quantity += quantity;
    if (inGift) entry.inGift = true;
    needs.set(key, entry);
  };
  for (const line of lines) {
    if (line.productId === GIFT_SET_ID) (line.gift?.items || []).forEach((id) => add(id, line.choices, line.quantity, true));
    else add(line.productId, line.choices, line.quantity);
  }
  return needs;
}

// Throws a readable message if the order asks for more than is left.
export function checkStock(lines: OrderLineInput[], settings?: ProductSettings) {
  for (const need of stockNeeds(lines, settings).values()) {
    const left = stockLeft(need.productId, need.value === undefined ? undefined : { [settingFor(need.productId, settings).optionStock!.option]: need.value }, settings);
    if (left === undefined || need.quantity <= left) continue;
    if (need.value === '?') {
      const product = products.find((item) => item.id === need.productId)?.name || 'An item';
      throw new Error(need.inGift ? `${product} can’t go in a gift set right now. Please order it on its own.` : `Please choose the ${settingFor(need.productId, settings).optionStock!.option.toLowerCase()} for ${product}.`);
    }
    const name = `${products.find((item) => item.id === need.productId)?.name || 'An item'}${need.value ? ` (${need.value})` : ''}`;
    throw new Error(left === 0 ? `${name} is sold out. Please remove it from your bag.` : `Only ${left} left of ${name}. Please lower the quantity.`);
  }
}

// ---------------------------------------------------------------- gift sets
// A gift set is built from the individual products and comes with a written card.
// Its price is the sum of the items (no set discount yet: to decide).
export const GIFT_SET_ID = 'gift-set';
export const GIFT_SET_SIZE = { min: 2, max: 6 };
export const GIFT_CARD_LIMITS = { to: 40, from: 40, message: 300, lines: 8 };
export type GiftCard = { to: string; from: string; message: string };
export type GiftInput = { items: string[]; card: GiftCard };

// Products that can go in a gift set: every product with a page except the set itself.
export const giftable = (id: string) => id !== GIFT_SET_ID && products.some((item) => item.id === id && item.details);

// Checks a gift set and works out its price. Throws a readable message if anything doesn't fit.
export function checkGift(gift: GiftInput | undefined, settings?: ProductSettings): { gift: GiftInput; price: number } {
  const items = Array.isArray(gift?.items) ? gift!.items.filter((id) => typeof id === 'string') : [];
  if (items.length < GIFT_SET_SIZE.min || items.length > GIFT_SET_SIZE.max) throw new Error(`A gift set has ${GIFT_SET_SIZE.min} to ${GIFT_SET_SIZE.max} items.`);
  let price = 0;
  for (const id of items) {
    const product = products.find((item) => item.id === id);
    const setting = settingFor(id, settings);
    if (!giftable(id) || setting.status !== 'available' || !setting.price) throw new Error(`${product?.name || 'An item in the gift set'} isn’t available right now. Please change the gift set.`);
    price += setting.price;
  }
  const text = (value: unknown, max: number) => (typeof value === 'string' ? value.replace(/\r/g, '').trim().slice(0, max) : '');
  const message = text(gift?.card?.message, GIFT_CARD_LIMITS.message).split('\n').slice(0, GIFT_CARD_LIMITS.lines).join('\n');
  if (!message) throw new Error('Write a message for the gift card.');
  return { gift: { items, card: { to: text(gift?.card?.to, GIFT_CARD_LIMITS.to), from: text(gift?.card?.from, GIFT_CARD_LIMITS.from), message } }, price };
}

export type OrderLineInput = { productId: string; choices: Record<string, string>; quantity: number; gift?: GiftInput };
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
    const giftSet = line.productId === GIFT_SET_ID && setting.status === 'available' ? checkGift(line.gift, settings) : undefined;
    const unitPrice = giftSet ? giftSet.price : setting.price;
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
    return { productId: product.id, choices, quantity, name: product.name, unitPrice, lineTotal: unitPrice * quantity, ...(giftSet ? { gift: giftSet.gift } : {}) };
  });
  checkStock(lines, settings);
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
