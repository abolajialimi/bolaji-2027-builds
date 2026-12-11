// The SJT shop catalog. Edit this file to change products, prices, options and details.
// Anything not yet confirmed with a sample stays as a "To confirm" note rather than a guess:
// fill it in once the sample arrives, then remove the item from `toConfirm`.
//
// Facts below come from docs/IDEA.md (vendor check, Dec 10, 2026): Printify 20oz tumbler,
// wraparound print, 3 blank colours, hand-wash only, base $17.32–23.30, US shipping from $6.89.

export type ShopCategory = 'Drinkware' | 'Pantry' | 'Paper' | 'Art';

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
// Infused tea is a Pantry product (below), not a print design.
export const DESIGN_COLLECTIONS = ['Ankara pattern', 'Abstract art', 'Fruit smoothie art', 'Faith · Psalms'];

// Pantry products are food. Zero-inventory rule (docs/IDEA.md): a partner holds the stock
// and ships each order, or they start as affiliate links. Never stock at home.
const PANTRY_TO_CONFIRM = [
  'Choose a partner who holds the stock and ships (private-label or dropship), or start with affiliate links',
  'Check food labelling, allergen and food-safety rules for selling under the SJT name',
  'Order samples, taste-test and photograph them',
  'Set the price',
  'Use wellness wording only (for example “supports digestion”), never cure claims',
];
const PANTRY_FULFILMENT = 'Packed and shipped by a food partner who holds the stock, so nothing is stored by SJT. Partner and shipping cost to confirm.';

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
  {
    id: 'infused-tea',
    name: 'Infused tea blends',
    category: 'Pantry',
    description: 'Loose blends for the slow cups in the journal: ginger, mint, hibiscus, rooibos.',
    image: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=1200&q=85',
    imageAlt: 'Placeholder photo: a cup of milky tea with biscuits',
    timing: 'LATER · CONCEPT',
    details: {
      launch: 'after the cup store',
      summary: 'The teas from the journal, ready to steep. Each blend matches an SJT recipe, so the story and the method are one click away, and it sits naturally beside the slow tea mug.',
      options: [
        { name: 'Blend', values: ['Ginger infusion', 'Fresh mint', 'Hibiscus', 'Rooibos orange', 'Apple cinnamon'], note: 'Based on the SJT tea recipes. Final blends depend on the partner.' },
        { name: 'Size', values: [], note: 'Pouch sizes listed once the partner is chosen.' },
      ],
      specs: [
        { label: 'Format', value: 'To confirm (loose leaf or tea bags)' },
        { label: 'Ingredients', value: 'To confirm with partner, organic where possible' },
        { label: 'Caffeine', value: 'To confirm per blend' },
      ],
      care: ['Store sealed in a cool, dry place', 'Steeping guide printed on each pouch (to write)'],
      fulfilment: PANTRY_FULFILMENT,
      toConfirm: PANTRY_TO_CONFIRM,
    },
  },
  {
    id: 'smoothie-set',
    name: 'The smoothie set',
    category: 'Pantry',
    description: 'The dry add-ins behind the journal blends, measured for a week of mornings.',
    image: 'https://images.unsplash.com/photo-1505252585461-04db1eb84625?auto=format&fit=crop&w=1200&q=85',
    imageAlt: 'Placeholder photo: layered smoothies in jars topped with fruit',
    timing: 'LATER · CONCEPT',
    details: {
      launch: 'after the cup store',
      summary: 'A set of the seeds and powders the SJT smoothies lean on, so you only need to add fresh fruit and greens. It comes with recipe cards for the blends it was made for.',
      options: [
        { name: 'Set', values: [], note: 'Contents to choose, for example chia, flax, oats and cacao.' },
      ],
      specs: [
        { label: 'Contents', value: 'To confirm with partner' },
        { label: 'Makes', value: 'To confirm (planned: a week of smoothies)' },
        { label: 'Allergens', value: 'To confirm with partner' },
      ],
      care: ['Store sealed in a cool, dry place'],
      fulfilment: PANTRY_FULFILMENT,
      toConfirm: ['Decide what goes in the set', ...PANTRY_TO_CONFIRM],
    },
  },
  {
    id: 'chia',
    name: 'Chia seeds',
    category: 'Pantry',
    description: 'The everyday spoonful for smoothies, overnight oats and puddings.',
    image: 'https://images.unsplash.com/photo-1553530666-ba11a7da3888?auto=format&fit=crop&w=1200&q=85',
    imageAlt: 'Placeholder photo: berry smoothies topped with strawberries and blueberries',
    timing: 'LATER · CONCEPT',
    details: {
      launch: 'after the cup store',
      summary: 'Chia seeds for thickening smoothies and making overnight puddings. A small, everyday product that pairs with the smoothie set and the recipes.',
      options: [
        { name: 'Size', values: [], note: 'Bag sizes listed once the partner is chosen.' },
      ],
      specs: [
        { label: 'Ingredients', value: 'Chia seeds; organic to confirm with partner' },
        { label: 'Origin', value: 'To confirm with partner' },
      ],
      care: ['Store sealed in a cool, dry place'],
      fulfilment: PANTRY_FULFILMENT,
      toConfirm: PANTRY_TO_CONFIRM,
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
