// Small pieces for showing a gift set anywhere (bag, checkout, order pages, admin, shop card)
// without loading the gift set builder.

import { products, type Product } from '../../content/shop-catalog';
import type { GiftInput } from '../../content/shop-pricing';

export const productById = (id: string) => products.find((item) => item.id === id);

// Counts repeated items: ["mug", "mug", "cup"] → [["mug", 2], ["cup", 1]].
function counted(items: string[]) {
  const counts = new Map<string, number>();
  items.forEach((id) => counts.set(id, (counts.get(id) || 0) + 1));
  return [...counts.entries()];
}

export const giftThumb = (gift: GiftInput) => gift.items.map((id) => productById(id)?.image).find(Boolean) || '/shop/cup.webp';

// One line per item and the card, for the bag, checkout, order pages and admin.
export function GiftSummary({ gift }: { gift: GiftInput }) {
  return <span className="gift-summary">
    <span>Includes: {counted(gift.items).map(([id, count]) => `${productById(id)?.name || id}${count > 1 ? ` ×${count}` : ''}`).join(', ')}</span>
    <span className="gift-summary-card">Card{gift.card.to ? ` to ${gift.card.to}` : ''}: “{gift.card.message}”{gift.card.from ? ` — ${gift.card.from}` : ''}</span>
  </span>;
}

// Four product pictures in a square, for the shop card.
export function GiftCollage({ ids = ['cup', 'mug', 'coasters', 'cutting-board'] }: { ids?: string[] }) {
  const images = ids.map((id) => productById(id)).filter((item): item is Product => Boolean(item?.image)).slice(0, 4);
  return <div className="gift-collage" role="img" aria-label="A gift set: a tumbler, a mug, coasters and a cutting board in one design">
    {images.map((item) => <img key={item.id} src={item.image} alt="" loading="lazy" />)}
  </div>;
}
