// A design is a plain object (so it can be saved and later sent with an order). The renderer
// draws it onto any canvas: the 3D texture, the flat editor and the thumbnails all use it.

import type { PreviewKind } from '../../content/shop-catalog';
import { paintPattern, patternById, type Palette, paletteByName } from './patterns';
import { stickerById } from './stickers';

// The print area for each product, in pixels, and where a name goes by default.
export const PRINT_AREAS: Record<PreviewKind, { w: number; h: number; text: { x: number; y: number; size: number }; note: string }> = {
  tumbler: { w: 2048, h: 1182, text: { x: 0.5, y: 0.5, size: 0.14 }, note: 'Wraps all the way round. The middle is the front; the left and right edges meet at the back.' },
  'insulated-cup': { w: 2048, h: 1182, text: { x: 0.5, y: 0.5, size: 0.14 }, note: 'Wraps all the way round. The middle is the front; the left and right edges meet at the back.' },
  'plastic-cup': { w: 2048, h: 1060, text: { x: 0.5, y: 0.5, size: 0.14 }, note: 'Sits between the clear walls, all the way round. The middle is the front; the edges meet at the back.' },
  'cutting-board': { w: 1540, h: 1100, text: { x: 0.5, y: 0.88, size: 0.07 }, note: 'The top of the board, edge to edge. A name goes along the bottom by default.' },
  'phone-case': { w: 800, h: 1600, text: { x: 0.5, y: 0.85, size: 0.07 }, note: 'The back of the case. Leave the top left clear: the camera cut-out goes there.' },
  mug: { w: 2048, h: 684, text: { x: 0.5, y: 0.5, size: 0.16 }, note: 'Wraps round the mug. The middle is the front; the handle is on the right.' },
  coasters: { w: 1024, h: 1024, text: { x: 0.5, y: 0.8, size: 0.09 }, note: 'The top of each coaster. All four use the same design.' },
  canvas: { w: 1200, h: 1500, text: { x: 0.5, y: 0.85, size: 0.06 }, note: 'The front of the canvas; the outer edge wraps round the frame.' },
  book: { w: 1000, h: 1400, text: { x: 0.5, y: 0.86, size: 0.05 }, note: 'The front cover. The title panel sits on top of your design.' },
  'recipe-deck': { w: 1000, h: 1400, text: { x: 0.5, y: 0.5, size: 0.07 }, note: 'The back of every card.' },
  apron: { w: 1024, h: 1600, text: { x: 0.5, y: 0.2, size: 0.05 }, note: 'The front of the apron, edge to edge.' },
  tshirt: { w: 1000, h: 1150, text: { x: 0.5, y: 0.9, size: 0.07 }, note: 'The chest print area.' },
};

export const FONTS = [
  { name: 'Classic', css: "600 {size}px Fraunces, Georgia, serif" },
  { name: 'Clean', css: "600 {size}px 'DM Sans', Helvetica, sans-serif" },
  { name: 'Typewriter', css: "{size}px 'DM Mono', Courier, monospace" },
  { name: 'Script', css: "italic {size}px 'Snell Roundhand', 'Brush Script MT', cursive" },
  { name: 'Bold', css: "900 {size}px 'Arial Black', Impact, sans-serif" },
];

// Background: a ready-made pattern, one of the customer's own images, or a pattern they build
// by repeating a sticker or an image.
export type Background =
  | { type: 'pattern'; id: string; palette: Palette; scale: number; rotation: number }
  | { type: 'image'; imageId: string; zoom: number }
  | { type: 'build'; motif: Motif; layout: 'grid' | 'offset' | 'scatter'; size: number; spacing: number; turn: number; colour: string };

export type Motif = { kind: 'sticker'; id: string } | { kind: 'image'; id: string };

// Items placed on top of the background. Positions and sizes are fractions of the print area,
// so a design keeps its layout at any resolution.
export type Item =
  | { uid: string; type: 'sticker'; id: string; x: number; y: number; size: number; rotation: number }
  | { uid: string; type: 'image'; imageId: string; x: number; y: number; size: number; rotation: number }
  | { uid: string; type: 'text'; value: string; font: string; colour: string; pill: boolean; pillColour: string; x: number; y: number; size: number; rotation: number };

export type DesignSpec = { background: Background; items: Item[] };

export function patternBackground(id: string): Background {
  return { type: 'pattern', id, palette: [...paletteByName(patternById(id).palette)] as Palette, scale: 1, rotation: 0 };
}

export function defaultSpec(): DesignSpec {
  return { background: patternBackground('ankara-diamond'), items: [] };
}

export const newUid = () => Math.random().toString(36).slice(2, 9);

export function newText(kind: PreviewKind, value = ''): Item {
  const place = PRINT_AREAS[kind].text;
  return { uid: newUid(), type: 'text', value, font: 'Classic', colour: '#26332b', pill: true, pillColour: '#fffdf8', x: place.x, y: place.y, size: place.size, rotation: 0 };
}

// The customer's own images. They stay in this browser tab: nothing is uploaded.
export type UserImage = { id: string; name: string; src: string; width: number; height: number; image: HTMLImageElement };
export const userImages = new Map<string, UserImage>();

export function loadUserImage(file: File): Promise<UserImage> {
  return new Promise((resolve, reject) => {
    const src = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const entry = { id: newUid(), name: file.name, src, width: image.naturalWidth, height: image.naturalHeight, image };
      userImages.set(entry.id, entry);
      resolve(entry);
    };
    image.onerror = () => { URL.revokeObjectURL(src); reject(new Error('That file could not be opened as an image.')); };
    image.src = src;
  });
}

// Bounding boxes of the items as drawn, in canvas pixels, for selecting and dragging.
export type ItemBox = { uid: string; x: number; y: number; w: number; h: number };

export function drawMotif(ctx: CanvasRenderingContext2D, motif: Motif, size: number) {
  if (motif.kind === 'sticker') { stickerById(motif.id).draw(ctx, size); return; }
  const entry = userImages.get(motif.id);
  if (!entry) return;
  const k = size / Math.max(entry.width, entry.height);
  ctx.drawImage(entry.image, -entry.width * k / 2, -entry.height * k / 2, entry.width * k, entry.height * k);
}

function paintBuilt(ctx: CanvasRenderingContext2D, w: number, h: number, bg: Extract<Background, { type: 'build' }>) {
  ctx.fillStyle = bg.colour;
  ctx.fillRect(0, 0, w, h);
  const m = Math.max(w, h);
  const size = m * 0.08 * bg.size;
  const step = size * bg.spacing;
  let seed = 11;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  if (bg.layout === 'scatter') {
    const count = Math.round(w * h / (step * step));
    for (let i = 0; i < count; i += 1) {
      ctx.save(); ctx.translate(rand() * w, rand() * h); ctx.rotate((rand() - 0.5) * 2 * Math.PI * bg.turn / 180 + (rand() - 0.5));
      drawMotif(ctx, bg.motif, size * (0.75 + rand() * 0.5));
      ctx.restore();
    }
    return;
  }
  for (let row = -1, y = step / 2 - step; y < h + step; row += 1, y += step) {
    for (let x = step / 2 - step + (bg.layout === 'offset' && row % 2 ? step / 2 : 0); x < w + step; x += step) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(bg.turn * Math.PI / 180 * (bg.layout === 'offset' && row % 2 ? -1 : 1));
      drawMotif(ctx, bg.motif, size);
      ctx.restore();
    }
  }
}

// Draws the whole design and returns where each item ended up.
export function renderDesign(canvas: HTMLCanvasElement, spec: DesignSpec, onAsset?: () => void): ItemBox[] {
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];
  const { width: w, height: h } = canvas;
  const bg = spec.background;
  ctx.save();
  if (bg.type === 'pattern') paintPattern(ctx, w, h, bg.id, bg.palette, bg.scale, bg.rotation, onAsset);
  else if (bg.type === 'build') paintBuilt(ctx, w, h, bg);
  else {
    const entry = userImages.get(bg.imageId);
    ctx.fillStyle = '#efe6d6';
    ctx.fillRect(0, 0, w, h);
    if (entry) {
      const k = Math.max(w / entry.width, h / entry.height) * bg.zoom;
      ctx.drawImage(entry.image, (w - entry.width * k) / 2, (h - entry.height * k) / 2, entry.width * k, entry.height * k);
    }
  }
  ctx.restore();

  const boxes: ItemBox[] = [];
  spec.items.forEach((item) => {
    const x = item.x * w;
    const y = item.y * h;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(item.rotation * Math.PI / 180);
    if (item.type === 'text') {
      if (!item.value.trim()) { ctx.restore(); return; }
      const fontSize = h * item.size;
      ctx.font = (FONTS.find((font) => font.name === item.font) || FONTS[0]).css.replace('{size}', String(fontSize));
      const tw = ctx.measureText(item.value).width;
      const padX = fontSize * 0.5;
      const boxW = tw + padX * 2;
      const boxH = fontSize * 1.5;
      if (item.pill) {
        ctx.fillStyle = item.pillColour;
        ctx.globalAlpha = 0.92;
        ctx.beginPath(); ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, boxH / 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = item.colour;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.value, 0, fontSize * 0.04);
      boxes.push({ uid: item.uid, x: x - boxW / 2, y: y - boxH / 2, w: boxW, h: boxH });
    } else {
      const size = Math.min(w, h) * item.size;
      drawMotif(ctx, item.type === 'sticker' ? { kind: 'sticker', id: item.id } : { kind: 'image', id: item.imageId }, size);
      boxes.push({ uid: item.uid, x: x - size / 2, y: y - size / 2, w: size, h: size });
    }
    ctx.restore();
  });
  return boxes;
}

// Saved designs keep everything except the customer's images, which stay in the browser tab.
export function storableSpec(spec: DesignSpec): DesignSpec {
  return {
    background: spec.background.type === 'image' || (spec.background.type === 'build' && spec.background.motif.kind === 'image') ? patternBackground('ankara-diamond') : spec.background,
    items: spec.items.filter((item) => item.type !== 'image'),
  };
}
