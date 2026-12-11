// The SJT shop catalog. Edit this file to change products, prices, options and details.
// Anything not yet confirmed with a sample stays as a "To confirm" note rather than a guess:
// fill it in once the sample arrives, then remove the item from `toConfirm`.
//
// Facts below come from docs/IDEA.md (vendor check, Dec 10, 2026): Printify 20oz tumbler,
// wraparound print, 3 blank colours, hand-wash only, base $17.32–23.30, US shipping from $6.89.

export type ShopCategory = 'Drinkware' | 'Paper' | 'Art';

export type ProductOption = { name: string; values: string[]; note?: string };

export type ProductDetails = {
  plannedPrice?: string;      // shown as "Planned price"; leave empty until decided
  launch: string;             // e.g. "Q3 2027"
  summary: string;            // a few sentences for the product page
  options: ProductOption[];   // choices the customer will make (shown as a preview)
  specs: { label: string; value: string }[];
  care: string[];
  fulfilment: string;         // how it's made and shipped
  toConfirm: string[];        // open questions before it can go on sale
};

export type Product = {
  id: string;                 // web address: /shop/<id>. Don't change once shared
  name: string;
  category: ShopCategory;
  description: string;        // one line for the catalog card
  image: string;
  imageAlt: string;
  timing: string;             // label on the card, e.g. "Q3 · DEVELOPMENT"
  details?: ProductDetails;   // products with details get their own page
};

// The design collections confirmed in docs/IDEA.md. Every printed product can carry them.
export const DESIGN_COLLECTIONS = ['Ankara pattern', 'Abstract art', 'Fruit smoothie art', 'Faith · Psalms', 'Infused tea'];

export const products: Product[] = [
  {
    id: 'cup',
    name: 'The everyday tumbler',
    category: 'Drinkware',
    description: 'A print-on-demand cup with a wrap designed for the daily blend.',
    image: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=1200&q=85',
    imageAlt: 'Placeholder photo: a reusable drink bottle',
    timing: 'Q3 · DEVELOPMENT',
    details: {
      plannedPrice: '$42–45',
      launch: 'Q3 2027',
      summary: 'A 20oz insulated tumbler for the morning smoothie or the iced tea that lasts all afternoon. The SJT artwork wraps all the way around the cup, and you’ll be able to add a name to make it yours.',
      options: [
        { name: 'Design', values: DESIGN_COLLECTIONS },
        { name: 'Blank colour', values: [], note: 'Three colours from the vendor. Listed once the samples arrive.' },
        { name: 'Name or short text', values: ['Optional personalisation'] },
      ],
      specs: [
        { label: 'Size', value: '20oz' },
        { label: 'Print', value: 'Full wraparound design, heat-printed into the coating (not a sticker)' },
        { label: 'Lid and straw', value: 'To confirm with sample' },
        { label: 'Insulation', value: 'To confirm with sample' },
      ],
      care: ['Hand-wash only', 'Not for the dishwasher or microwave'],
      fulfilment: 'Printed to order by our print partner and shipped straight to you. US shipping from about $6.89; other countries to confirm.',
      toConfirm: ['Order samples and photograph them', 'List the three blank colours', 'Confirm lid, straw and insulation', 'Set the final price (planned $42–45)', 'Connect checkout and the print partner'],
    },
  },
  {
    id: 'mug',
    name: 'The slow tea mug',
    category: 'Drinkware',
    description: 'A ceramic companion for steeped things and quiet starts.',
    image: 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=1200&q=85',
    imageAlt: 'Placeholder photo: ceramic cups arranged on a table',
    timing: 'Q3 · DEVELOPMENT',
    details: {
      launch: 'Q3 2027',
      summary: 'A ceramic mug for tea that’s steeped slowly, made for the quiet first cup of the day. It carries the same SJT designs as the tumbler, so they belong together on the table.',
      options: [
        { name: 'Design', values: DESIGN_COLLECTIONS },
        { name: 'Size', values: [], note: 'Sizes listed once the vendor and samples are chosen.' },
      ],
      specs: [
        { label: 'Material', value: 'Ceramic' },
        { label: 'Print', value: 'Printed design; placement to confirm with sample' },
        { label: 'Size', value: 'To confirm with sample' },
      ],
      care: ['Care instructions to confirm with the vendor (dishwasher and microwave safety)'],
      fulfilment: 'Printed to order by our print partner and shipped straight to you. Shipping cost to confirm.',
      toConfirm: ['Choose the mug blank and vendor', 'Order a sample and photograph it', 'List sizes and care instructions', 'Set the price', 'Connect checkout and the print partner'],
    },
  },
  { id: 'coasters', name: 'Table notes coasters', category: 'Art', description: 'A small surface for fruit color, abstract forms, and a resting glass.', image: 'https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?auto=format&fit=crop&w=900&q=85', imageAlt: 'Colorful art and home objects', timing: 'Q4 · CONCEPT' },
  { id: 'recipe-book', name: 'The SJT recipe book', category: 'Paper', description: 'A print-on-demand collection shaped from the journal recipes.', image: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=900&q=85', imageAlt: 'Open books on a shelf', timing: 'Q4 · CONCEPT' },
  { id: 'recipe-cards', name: 'A little recipe deck', category: 'Paper', description: 'Kitchen-friendly cards with the story, ingredients, and method together.', image: 'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=85', imageAlt: 'Notebook and writing tools on a desk', timing: 'Q4 · CONCEPT' },
  { id: 'canvas', name: 'Fruit study no. 01', category: 'Art', description: 'A bright print from the SJT fruit and abstract design family.', image: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?auto=format&fit=crop&w=900&q=85', imageAlt: 'Framed colorful artwork on a wall', timing: 'Q4 · CONCEPT' },
];

export function productPath(id: string) {
  return `/shop/${id}`;
}
