// Sample artwork for the 3D product preview, drawn in code so the preview works before the
// real artwork exists. Each one is a stand-in: when a finished design is ready, put the image
// in public/designs/ and list it in DESIGN_IMAGES below; it then replaces the sample on every
// product.
//
// Each product passes a canvas shaped like its print area (a cup's flat wrap, a coaster top,
// a card back, an apron front). The samples scale to whatever shape they are given.

export const DESIGN_IMAGES: Record<string, string> = {
  // 'Ankara pattern': '/designs/ankara-01.png',
};

type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

// Ankara-inspired: bold repeating geometric motifs in saturated colours. An original sample,
// not a copy of any real fabric.
const ankara: Draw = (ctx, w, h) => {
  const palette = ['#d9481c', '#f2b705', '#1d6e5b', '#26305e', '#e86a92'];
  ctx.fillStyle = '#f4e3c3';
  ctx.fillRect(0, 0, w, h);
  const size = Math.max(w, h) / 12;
  for (let row = 0; row * size < h; row += 1) {
    for (let col = 0; col * size < w; col += 1) {
      const x = col * size + size / 2;
      const y = row * size + size / 2;
      const accent = palette[(row + col * 3 + 2) % palette.length];
      ctx.fillStyle = palette[(row * 2 + col) % palette.length];
      if ((row + col) % 2 === 0) {
        ctx.beginPath(); ctx.arc(x, y, size * 0.42, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f4e3c3';
        ctx.beginPath(); ctx.arc(x, y, size * 0.26, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = accent;
        ctx.beginPath(); ctx.arc(x, y, size * 0.13, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(x, y - size * 0.45); ctx.lineTo(x + size * 0.45, y); ctx.lineTo(x, y + size * 0.45); ctx.lineTo(x - size * 0.45, y);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = size * 0.07;
        ctx.stroke();
      }
    }
  }
};

// Abstract: soft overlapping shapes in the SJT palette with a flowing line.
const abstract: Draw = (ctx, w, h) => {
  const colours = ['#a76b4e', '#526b49', '#d8a25a', '#c9826b', '#3d5a63', '#9aab87'];
  ctx.fillStyle = '#efe6d6';
  ctx.fillRect(0, 0, w, h);
  const size = Math.max(w, h) / 5;
  ctx.globalAlpha = 0.85;
  let n = 0;
  for (let y = size * 0.4; y < h + size; y += size * 0.9) {
    for (let x = (n % 2) * size * 0.5; x < w + size; x += size) {
      n += 1;
      ctx.fillStyle = colours[n % colours.length];
      ctx.beginPath();
      ctx.ellipse(x, y, size * (0.35 + (n % 3) * 0.08), size * (0.26 + (n % 4) * 0.05), n, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#2f3a33';
  ctx.lineWidth = size * 0.035;
  for (let line = 0.3; line < 1; line += 0.4) {
    ctx.beginPath();
    for (let x = 0; x <= w; x += 6) ctx.lineTo(x, h * line + Math.sin(x / size * 2.2) * size * 0.25);
    ctx.stroke();
  }
};

// Fruit smoothie art: citrus slices and berries on a warm ground.
const fruit: Draw = (ctx, w, h) => {
  ctx.fillStyle = '#fbe9d0';
  ctx.fillRect(0, 0, w, h);
  const cell = Math.max(w, h) / 8;
  const fruits = [['#e8890c', '#f7b733'], ['#8db32d', '#c7dd6a'], ['#e0475b', '#f28a8a']];
  let n = 0;
  for (let row = 0; row * cell < h + cell; row += 1) {
    for (let col = 0; col * cell < w + cell; col += 1) {
      n += 1;
      const x = col * cell + (row % 2) * cell / 2;
      const y = row * cell;
      const r = cell * 0.36;
      const [rind, flesh] = fruits[(row + col) % fruits.length];
      ctx.fillStyle = rind;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = flesh;
      ctx.beginPath(); ctx.arc(x, y, r * 0.86, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff8ea';
      ctx.lineWidth = r * 0.06;
      for (let i = 0; i < 8; i += 1) {
        const angle = i * Math.PI / 4 + n;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(angle) * r * 0.86, y + Math.sin(angle) * r * 0.86); ctx.stroke();
      }
      ctx.fillStyle = '#5b3a8c';
      ctx.beginPath(); ctx.arc(x + cell / 2, y + cell / 2, cell * 0.08, 0, Math.PI * 2); ctx.fill();
    }
  }
};

// Faith: a verse in serif type (Psalm 118:24, King James Version, public domain), sized to fit.
const VERSE = 'This is the day which the LORD hath made; we will rejoice and be glad in it.';
const faith: Draw = (ctx, w, h) => {
  const m = Math.min(w, h);
  ctx.fillStyle = '#26305e';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#d8b56a';
  ctx.lineWidth = m * 0.012;
  ctx.strokeRect(m * 0.05, m * 0.05, w - m * 0.1, h - m * 0.1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Shrink the type until the wrapped verse fits inside the frame.
  const maxWidth = w * 0.78;
  let size = m * 0.13;
  let lines: string[] = [];
  for (; size > 8; size *= 0.92) {
    ctx.font = `italic ${size}px Georgia, serif`;
    lines = [];
    let line = '';
    VERSE.split(' ').forEach((word) => {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width > maxWidth && line) { lines.push(line); line = word; } else line = next;
    });
    lines.push(line);
    if (lines.length * size * 1.35 + size * 1.4 < h * 0.7) break;
  }
  ctx.fillStyle = '#f4e3c3';
  const top = h / 2 - (lines.length * size * 1.35 + size * 0.9) / 2 + size * 0.6;
  lines.forEach((line, index) => ctx.fillText(line, w / 2, top + index * size * 1.35));
  ctx.fillStyle = '#d8b56a';
  ctx.font = `${size * 0.55}px Georgia, serif`;
  ctx.fillText('PSALM 118:24', w / 2, top + lines.length * size * 1.35 + size * 0.2);
};

const SAMPLES: Record<string, Draw> = {
  'Ankara pattern': ankara,
  'Abstract art': abstract,
  'Fruit smoothie art': fruit,
  'Faith · Psalms': faith,
};

// Where a personalised name goes, as fractions of the print area.
export type NamePlacement = { x: number; y: number; size: number };

function drawName(ctx: CanvasRenderingContext2D, name: string, place: NamePlacement, w: number, h: number) {
  const fontSize = h * place.size;
  ctx.font = `600 ${fontSize}px Georgia, serif`;
  const width = ctx.measureText(name).width;
  const padX = fontSize * 0.5;
  const boxH = fontSize * 1.5;
  const x = w * place.x;
  const y = h * place.y;
  ctx.fillStyle = 'rgba(255, 253, 248, 0.92)';
  ctx.beginPath();
  ctx.roundRect(x - width / 2 - padX, y - boxH / 2, width + padX * 2, boxH, boxH / 2);
  ctx.fill();
  ctx.fillStyle = '#26332b';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, x, y + fontSize * 0.04);
}

const imageCache = new Map<string, HTMLImageElement>();

// Draws the chosen design (a real image if one is listed, otherwise the sample) and, when a
// placement is given, the optional name. Calls onReady again once a real image has loaded.
export function drawDesign(canvas: HTMLCanvasElement, design: string, name = '', namePlacement?: NamePlacement, onReady?: () => void) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { width: w, height: h } = canvas;
  const src = DESIGN_IMAGES[design];
  const image = src ? imageCache.get(src) : undefined;
  if (src && !image) {
    const loading = new Image();
    loading.onload = () => { imageCache.set(src, loading); onReady?.(); };
    loading.src = src;
  }
  if (image) {
    // Cover the print area without stretching.
    const scale = Math.max(w / image.width, h / image.height);
    ctx.drawImage(image, (w - image.width * scale) / 2, (h - image.height * scale) / 2, image.width * scale, image.height * scale);
  } else (SAMPLES[design] || abstract)(ctx, w, h);
  if (namePlacement && name.trim()) drawName(ctx, name.trim(), namePlacement, w, h);
}

export function isSampleDesign(design: string) {
  return !DESIGN_IMAGES[design];
}
