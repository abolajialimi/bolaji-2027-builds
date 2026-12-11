// The SJT shop catalog. Edit this file to change products, prices, options and details.
// Anything not yet confirmed with a sample stays as a "To confirm" note rather than a guess:
// fill it in once the sample arrives, then remove the item from `toConfirm`.
//
// Facts below come from docs/IDEA.md (vendor check, Dec 10, 2026): Printify 20oz tumbler,
// wraparound print, 3 blank colours, hand-wash only, base $17.32–23.30, US shipping from $6.89.

export type ShopCategory = 'Gifts' | 'Drinkware' | 'Kitchen' | 'Apparel' | 'Accessories' | 'Pantry' | 'Paper' | 'Art';

// Products that get the 3D design preview on their page (src/DesignViewer.tsx).
export type PreviewKind = 'tumbler' | 'insulated-cup' | 'plastic-cup' | 'mug' | 'coasters' | 'canvas' | 'book' | 'recipe-deck' | 'apron' | 'tshirt' | 'cutting-board' | 'phone-case';

// `text` makes the option a short text box (for a name) instead of buttons.
export type ProductOption = { name: string; values: string[]; note?: string; text?: { maxLength: number; placeholder: string } };

export type ProductDetails = {
  plannedPrice?: string;      // shown as "Planned price"; leave empty until decided
  preview?: PreviewKind;      // shows the 3D preview with the Design and Name choices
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
  image?: string;             // no photo yet: the card shows a sample of the designs instead
  imageAlt?: string;
  stage: 'In development' | 'Concept'; // shown on the card and page; in-development items list first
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

const catalog: Product[] = [
  {
    // Built on its own page (src/shop/GiftSetPage.tsx) from the other products; the price is
    // the sum of the chosen items (content/shop-pricing.ts, checkGift).
    id: 'gift-set',
    name: 'Build a gift set',
    category: 'Gifts',
    description: 'Choose two to six SJT pieces, in one design, with a written card for the person who gets it.',
    stage: 'Concept',
    details: {
      launch: 'To decide',
      summary: 'Put together your own gift from the SJT shop: a cup and coasters, a mug and tea, a board and an apron. Everything comes in one design, packed together with a card carrying your message.',
      options: [
        { name: 'Design', values: DESIGN_COLLECTIONS, note: 'Used on every printed item in the set.' },
      ],
      specs: [
        { label: 'Items', value: 'Two to six, chosen from the shop' },
        { label: 'Card', value: 'Your message on an SJT card, included' },
        { label: 'Packaging', value: 'Gift box or wrap; to confirm with the print partner' },
      ],
      care: ['Each item keeps its own care instructions'],
      fulfilment: 'Each item is made to order. Whether the set ships in one box depends on the print partners (items from different partners may arrive separately), to confirm.',
      toConfirm: ['Decide whether the card is printed or handwritten, and its size', 'Check that items from different partners can ship together, and the gift box', 'Decide whether sets get a discount', 'Hide the price on the packing slip', 'Photograph a finished set'],
    },
  },
  {
    id: 'cup',
    name: 'The everyday tumbler',
    category: 'Drinkware',
    description: 'A printed tumbler with a lid and straw, wrapped in SJT artwork, for the daily blend.',
    stage: 'In development',
    image: '/shop/cup.webp',   // still of the 3D preview (see saveProductStills in src/DesignViewer.tsx)
    imageAlt: 'The tumbler in the Ankara diamond pattern, as in the 3D preview',
    details: {
      plannedPrice: '$42–45',
      preview: 'tumbler',
      launch: 'Q3 2027',
      summary: 'A 20oz insulated tumbler for the morning smoothie or the iced tea that lasts all afternoon. The SJT artwork wraps all the way around the cup, and you’ll be able to add a name to make it yours.',
      options: [
        { name: 'Design', values: DESIGN_COLLECTIONS },
        { name: 'Blank colour', values: [], note: 'Three colours from the vendor. Listed once the samples arrive.' },
        { name: 'Name or short text', values: [], note: 'Optional. Shown on the front of the cup.', text: { maxLength: 14, placeholder: 'e.g. Bolaji' } },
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
    id: 'insulated-cup',
    name: 'The insulated steel cup',
    category: 'Drinkware',
    description: 'A double-wall steel cup with a slider lid that keeps smoothies cold for hours.',
    stage: 'In development',
    image: '/shop/insulated-cup.webp',   // still of the 3D preview (see saveProductStills in src/DesignViewer.tsx)
    imageAlt: 'The insulated steel cup in the Ankara diamond pattern, as in the 3D preview',
    details: {
      launch: 'Q3 2027',
      preview: 'insulated-cup',
      summary: 'The heavy-duty cup: double-wall, vacuum-insulated stainless steel with a slider lid, so a smoothie stays cold and tea stays hot through the day. Your SJT design wraps the body, with room for a name.',
      options: [
        { name: 'Design', values: DESIGN_COLLECTIONS },
        { name: 'Size', values: [], note: 'Sizes to confirm with the supplier (for example 20oz and 30oz).' },
        { name: 'Name or short text', values: [], note: 'Optional. Shown on the front of the cup.', text: { maxLength: 14, placeholder: 'e.g. Bolaji' } },
      ],
      specs: [
        { label: 'Body', value: 'Double-wall vacuum-insulated stainless steel (to confirm with sample)' },
        { label: 'Lid', value: 'Slider lid; to confirm with sample' },
        { label: 'Decoration', value: 'Printed wrap or laser engraving, to decide' },
      ],
      care: ['Care instructions to confirm with the supplier'],
      fulfilment: 'Decorated to order by a partner from insulated steel blanks, then shipped straight to you. Nothing is stocked at home.',
      toConfirm: ['Choose the blank supplier and decorating partner', 'Decide printed wrap or engraving', 'Order samples and photograph them', 'Set the price', 'Connect checkout and the partner'],
    },
  },
  {
    id: 'plastic-cup',
    name: 'The insulated plastic cup',
    category: 'Drinkware',
    description: 'A light double-wall plastic cup with a lid and straw, for iced smoothies on the go.',
    stage: 'Concept',
    image: '/shop/plastic-cup.webp',   // still of the 3D preview (see saveProductStills in src/DesignViewer.tsx)
    imageAlt: 'The insulated plastic cup in the Ankara diamond pattern, as in the 3D preview',
    details: {
      launch: 'Q4 2027',
      preview: 'plastic-cup',
      summary: 'The lighter, lower-cost sibling of the steel cup: a double-wall plastic cup that keeps iced smoothies and juices cold without sweating on the table. Your SJT design sits between the two clear walls, with room for a name, and it comes with a lid and a reusable straw.',
      options: [
        { name: 'Design', values: DESIGN_COLLECTIONS },
        { name: 'Size', values: [], note: 'Sizes to confirm with the supplier (for example 16oz and 24oz).' },
        { name: 'Name or short text', values: [], note: 'Optional. Shown on the front of the cup.', text: { maxLength: 14, placeholder: 'e.g. Bolaji' } },
      ],
      specs: [
        { label: 'Body', value: 'Double-wall plastic; material and BPA-free rating to confirm with sample' },
        { label: 'Lid and straw', value: 'Screw lid with a reusable straw; to confirm with sample' },
        { label: 'Decoration', value: 'Printed design between the walls or a printed wrap, to decide' },
      ],
      care: ['Care instructions to confirm with the supplier (hand-wash or top rack, hot drinks or cold only)'],
      fulfilment: 'Printed to order by a partner from plastic cup blanks, then shipped straight to you. Nothing is stocked at home.',
      toConfirm: ['Choose the blank supplier and print partner', 'Confirm material, BPA-free rating and whether it is for cold drinks only', 'Order samples and photograph them', 'Set the price', 'Connect checkout and the partner'],
    },
  },
  {
    id: 'mug',
    name: 'The slow tea mug',
    category: 'Drinkware',
    description: 'A ceramic companion for steeped things and quiet starts.',
    stage: 'In development',
    image: '/shop/mug.webp',   // still of the 3D preview (see saveProductStills in src/DesignViewer.tsx)
    imageAlt: 'The mug in the Ankara diamond pattern, as in the 3D preview',
    details: {
      launch: 'Q3 2027',
      preview: 'mug',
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
    image: 'https://images.unsplash.com/photo-1563822249548-9a72b6353cd1?auto=format&fit=crop&w=1200&q=85',
    imageAlt: 'Placeholder photo: spoonfuls of loose herbal tea blends, from chamomile to hibiscus',
    stage: 'Concept',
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
    image: 'https://images.unsplash.com/photo-1603305873345-4de7eace6fbc?auto=format&fit=crop&w=1200&q=85',
    imageAlt: 'Placeholder photo: smoothie add-ins in small bowls: almonds, cacao, matcha and a protein powder',
    stage: 'Concept',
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
    image: 'https://images.unsplash.com/photo-1604768802835-899055f0e245?auto=format&fit=crop&w=1200&q=85',
    imageAlt: 'Placeholder photo: chia seeds spilling from a glass jar',
    stage: 'Concept',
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
  {
    id: 'coasters',
    name: 'Table notes coasters',
    category: 'Kitchen',
    description: 'A set of four for fruit colour, abstract forms and a resting glass.',
    stage: 'In development',
    image: '/shop/coasters.webp',   // still of the 3D preview (see saveProductStills in src/DesignViewer.tsx)
    imageAlt: 'The coaster set in the Ankara diamond pattern, as in the 3D preview',
    details: {
      launch: 'Q4 2027',
      preview: 'coasters',
      summary: 'A set of four coasters carrying the same designs as the cups, so the whole table matches. A natural add-on to the tumbler or mug, and part of the planned gift bundles.',
      options: [
        { name: 'Design', values: DESIGN_COLLECTIONS },
        { name: 'Shape', values: [], note: 'Round or square, to confirm with the print partner.' },
      ],
      specs: [
        { label: 'Set', value: 'Four coasters (planned)' },
        { label: 'Material', value: 'To confirm with sample (cork-backed or ceramic)' },
        { label: 'Print', value: 'Full design across the top' },
      ],
      care: ['Care instructions to confirm with the vendor'],
      fulfilment: 'Printed to order by our print partner and shipped straight to you. Shipping cost to confirm.',
      toConfirm: ['Order a sample and photograph it', 'Confirm size, material and print method with the print partner', 'Set the price', 'Connect checkout and the print partner'],
    },
  },
  {
    id: 'cutting-board',
    name: 'The prep cutting board',
    category: 'Kitchen',
    description: 'A printed cutting board for chopping fruit, then serving it at the table.',
    stage: 'In development',
    image: '/shop/cutting-board.webp',   // still of the 3D preview (see saveProductStills in src/DesignViewer.tsx)
    imageAlt: 'The cutting board in the Ankara diamond pattern, as in the 3D preview',
    details: {
      launch: 'Q4 2027',
      preview: 'cutting-board',
      summary: 'A cutting board for the smoothie and juice prep, carrying the same SJT designs as the cups and coasters, so it can go from chopping fruit to serving it. Part of the confirmed home collection, with room for a name or a short line.',
      options: [
        { name: 'Design', values: DESIGN_COLLECTIONS },
        { name: 'Size', values: [], note: 'Sizes to confirm with the print partner.' },
        { name: 'Name or short text', values: [], note: 'Optional. Shown along the bottom edge.', text: { maxLength: 20, placeholder: 'e.g. The Alimi kitchen' } },
      ],
      specs: [
        { label: 'Material', value: 'Printed tempered glass or printed wood, to decide with the print partner' },
        { label: 'Print', value: 'Full design across the top' },
        { label: 'Feet', value: 'Non-slip feet; to confirm with sample' },
      ],
      care: ['Care instructions to confirm with the vendor (hand-wash, dishwasher and knife use on the printed side)'],
      fulfilment: 'Printed to order by our print partner and shipped straight to you. Shipping cost to confirm.',
      toConfirm: ['Choose glass or wood and the print partner', 'Order a sample, test it with knives and photograph it', 'Confirm size and care', 'Set the price', 'Connect checkout and the print partner'],
    },
  },
  {
    id: 'recipe-book',
    name: 'The SJT recipe book',
    category: 'Paper',
    description: 'Smoothie, juice and organic tea recipes from the journal, each with its story.',
    stage: 'In development',
    image: '/shop/recipe-book.webp',   // still of the 3D preview (see saveProductStills in src/DesignViewer.tsx)
    imageAlt: 'The recipe book in the Ankara diamond pattern, as in the 3D preview',
    details: {
      launch: 'Q4 2027',
      preview: 'book',
      summary: 'The journal in print: smoothie, juice and organic tea recipes, each with its story, the why behind the ingredients and how often to enjoy it. The cover carries the same SJT designs as the cups.',
      options: [
        { name: 'Design', values: DESIGN_COLLECTIONS, note: 'Cover design. The final cover is chosen once; this shows the options.' },
        { name: 'Format', values: ['Paperback', 'Hardcover'] },
      ],
      specs: [
        { label: 'Recipes', value: 'To confirm (the journal recipes, organised by drink type)' },
        { label: 'Pages and size', value: 'To confirm' },
        { label: 'Printing', value: 'Printed on demand by Amazon KDP' },
      ],
      care: ['Keep away from the blender splash zone'],
      fulfilment: 'Printed and shipped by Amazon when ordered (Amazon KDP), and sold on Amazon. Nothing is stocked by SJT.',
      toConfirm: ['Compile the blog recipes into the manuscript', 'Design the cover and interior', 'Order a proof copy and photograph it', 'Set the list price', 'Publish on Amazon KDP and link it here'],
    },
  },
  {
    id: 'recipe-cards',
    name: 'A little recipe deck',
    category: 'Paper',
    description: 'Kitchen-friendly cards with the story, ingredients, and method together.',
    stage: 'Concept',
    image: '/shop/recipe-cards.webp',   // still of the 3D preview (see saveProductStills in src/DesignViewer.tsx)
    imageAlt: 'The recipe deck in the Ankara diamond pattern, as in the 3D preview',
    details: {
      launch: 'Q4 2027',
      preview: 'recipe-deck',
      summary: 'The SJT recipes as a deck of cards for the kitchen counter: story, ingredients and method on each card, with your chosen design on the back.',
      options: [
        { name: 'Design', values: DESIGN_COLLECTIONS, note: 'The design goes on the back of every card.' },
      ],
      specs: [
        { label: 'Cards', value: 'To confirm (planned: the 20 journal recipes)' },
        { label: 'Size and paper', value: 'To confirm with the print partner' },
      ],
      care: ['Wipe clean if the card finish allows; to confirm'],
      fulfilment: 'Printed to order by a card-printing partner and shipped straight to you. Partner to choose.',
      toConfirm: ['Choose a card-printing partner', 'Lay out the cards from the recipe files', 'Order a sample deck and photograph it', 'Set the price'],
    },
  },
  {
    id: 'apron',
    name: 'The prep apron',
    category: 'Kitchen',
    description: 'A full apron for blending mornings, in any SJT design, with your name.',
    stage: 'Concept',
    image: '/shop/apron.webp',   // still of the 3D preview (see saveProductStills in src/DesignViewer.tsx)
    imageAlt: 'The apron in the Ankara diamond pattern, as in the 3D preview',
    details: {
      launch: 'Q3 2027',
      preview: 'apron',
      summary: 'A full bib apron for the kitchen, printed edge to edge with your chosen design. Add a name across the chest to make it a gift.',
      options: [
        { name: 'Design', values: DESIGN_COLLECTIONS },
        { name: 'Name or short text', values: [], note: 'Optional. Shown across the chest.', text: { maxLength: 14, placeholder: 'e.g. Bolaji' } },
      ],
      specs: [
        { label: 'Print', value: 'All-over print on the front' },
        { label: 'Fabric and size', value: 'To confirm with sample' },
        { label: 'Straps', value: 'Neck strap and waist ties; adjustable to confirm' },
      ],
      care: ['Care instructions to confirm with the vendor'],
      fulfilment: 'Printed to order by our print partner and shipped straight to you. Shipping cost to confirm.',
      toConfirm: ['Order a sample and photograph it', 'Confirm size, material and print method with the print partner', 'Set the price', 'Connect checkout and the print partner'],
    },
  },
  {
    id: 'tshirt',
    name: 'The SJT tee',
    category: 'Apparel',
    description: 'A soft everyday T-shirt with an SJT design on the chest.',
    stage: 'In development',
    image: '/shop/tshirt.webp',   // still of the 3D preview (see saveProductStills in src/DesignViewer.tsx)
    imageAlt: 'The T-shirt in the Ankara diamond pattern, as in the 3D preview',
    details: {
      launch: 'Q3 2027',
      preview: 'tshirt',
      summary: 'An everyday T-shirt with your chosen SJT design printed on the front, from the Ankara pattern to the Psalms. Add a name under the design if you like.',
      options: [
        { name: 'Design', values: DESIGN_COLLECTIONS },
        { name: 'Shirt colour', values: ['White', 'Cream', 'Sage', 'Black'], note: 'Sample colours for the preview; final colours depend on the blank shirt chosen.' },
        { name: 'Name or short text', values: [], note: 'Optional. Printed under the design.', text: { maxLength: 14, placeholder: 'e.g. Bolaji' } },
        { name: 'Size', values: [], note: 'Sizes and size chart listed once the blank shirt is chosen.' },
      ],
      specs: [
        { label: 'Print', value: 'Front print on the chest (method to confirm)' },
        { label: 'Fabric', value: 'To confirm with sample' },
        { label: 'Fit', value: 'To confirm with sample' },
      ],
      care: ['Care instructions to confirm with the vendor'],
      fulfilment: 'Printed to order by our print partner and shipped straight to you. Shipping cost to confirm.',
      toConfirm: ['Choose the blank shirt and colours', 'Order samples in two sizes and photograph them', 'Add a size chart', 'Set the price', 'Connect checkout and the print partner'],
    },
  },
  {
    id: 'phone-case',
    name: 'The SJT phone case',
    category: 'Accessories',
    description: 'A printed phone case that carries your SJT design everywhere, with room for a name.',
    stage: 'In development',
    image: '/shop/phone-case.webp',   // still of the 3D preview (see saveProductStills in src/DesignViewer.tsx)
    imageAlt: 'The phone case in the Ankara diamond pattern, as in the 3D preview',
    details: {
      launch: 'Q4 2027',
      preview: 'phone-case',
      summary: 'The design you’d put on a cup, on the thing you carry all day. The full back of the case is printed edge to edge, with room for a name or a short line, and it’s one of the easiest pieces to personalise as a gift.',
      options: [
        { name: 'Design', values: DESIGN_COLLECTIONS },
        { name: 'Phone model', values: [], note: 'Models listed once the print partner is chosen (for example recent iPhone, Samsung Galaxy and Google Pixel).' },
        { name: 'Case type', values: [], note: 'Slim or tough, to confirm with the print partner.' },
        { name: 'Name or short text', values: [], note: 'Optional. Shown near the bottom of the back.', text: { maxLength: 16, placeholder: 'e.g. Bolaji' } },
      ],
      specs: [
        { label: 'Material', value: 'To confirm with sample (polycarbonate shell, often with a flexible inner lining)' },
        { label: 'Print', value: 'Full back, wrapping round the edges on some models; to confirm' },
        { label: 'Compatibility', value: 'To confirm: wireless charging and MagSafe depend on the case type' },
      ],
      care: ['Wipe clean with a damp cloth; care to confirm with the print partner'],
      fulfilment: 'Printed to order by our print partner and shipped straight to you. Shipping cost to confirm.',
      toConfirm: ['Choose the print partner and list the phone models', 'Order samples (slim and tough) and photograph them', 'Check wireless and MagSafe charging', 'Set the price', 'Connect checkout and the print partner'],
    },
  },
  {
    id: 'canvas',
    name: 'Kitchen canvas print',
    category: 'Art',
    description: 'A canvas for the kitchen wall in any SJT design, to match the cups and coasters.',
    stage: 'In development',
    image: '/shop/canvas.webp',   // still of the 3D preview (see saveProductStills in src/DesignViewer.tsx)
    imageAlt: 'The canvas print in the Ankara diamond pattern, as in the 3D preview',
    details: {
      launch: 'Q4 2027',
      preview: 'canvas',
      summary: 'A canvas print for the kitchen wall, in the same designs as the cups, coasters and apron, so the room and the table match.',
      options: [
        { name: 'Design', values: DESIGN_COLLECTIONS },
        { name: 'Size', values: [], note: 'Sizes listed once the print partner is chosen.' },
      ],
      specs: [
        { label: 'Print', value: 'Canvas, design wrapped around the edges (to confirm)' },
        { label: 'Frame', value: 'Ready to hang; frame options to confirm' },
      ],
      care: ['Dust with a dry cloth; keep out of direct steam'],
      fulfilment: 'Printed to order by our print partner and shipped straight to you. Shipping cost to confirm.',
      toConfirm: ['Order a sample and photograph it', 'Confirm size, material and print method with the print partner', 'Set the price', 'Connect checkout and the print partner'],
    },
  },
];

// In-development products list first; otherwise the order above is kept.
export const products = [...catalog].sort((a, b) => Number(b.stage === 'In development') - Number(a.stage === 'In development'));

export function productPath(id: string) {
  return `/shop/${id}`;
}
