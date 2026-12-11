// The SJT pattern library for the design studio. Every pattern is drawn in code so it can be
// recoloured, resized and rotated. Real artwork can replace a pattern later: put the image in
// public/designs/ and list it in PATTERN_IMAGES (the image is then used as drawn, without recolouring).

export const PATTERN_IMAGES: Record<string, string> = {
  // 'ankara-diamond': '/designs/ankara-diamond.png',
};

// A palette is five colours: background, then four pattern colours.
export type Palette = [string, string, string, string, string];

export const PALETTES: { name: string; colours: Palette }[] = [
  { name: 'Lagos sunset', colours: ['#f4e3c3', '#d9481c', '#f2b705', '#1d6e5b', '#26305e'] },
  { name: 'Matcha', colours: ['#eef0e2', '#526b49', '#9aab87', '#c9d6b4', '#2f3a33'] },
  { name: 'Hibiscus', colours: ['#fbe9ec', '#b0204a', '#e86a92', '#f2b705', '#3d1f2b'] },
  { name: 'Citrus', colours: ['#fbf3d6', '#e8890c', '#f7b733', '#8db32d', '#e0475b'] },
  { name: 'Indigo', colours: ['#e8ecf5', '#26305e', '#3d5a8a', '#8fa6cf', '#d8b56a'] },
  { name: 'Earth', colours: ['#efe6d6', '#a76b4e', '#d8a25a', '#526b49', '#3d5a63'] },
  { name: 'Berry', colours: ['#f6eaf2', '#5b3a8c', '#c03a6b', '#e0475b', '#2b5f8a'] },
  { name: 'Ink', colours: ['#fbfaf6', '#23262a', '#6b6f72', '#b8bcb8', '#a76b4e'] },
  { name: 'Midnight gold', colours: ['#26305e', '#f4e3c3', '#d8b56a', '#3d4a8a', '#a7b4e0'] },
];

export const COLLECTIONS = ['Ankara', 'Abstract', 'Fruit', 'Tea & botanicals', 'Faith', 'Geometric', 'Your photo'] as const;
export type Collection = typeof COLLECTIONS[number];

type Rand = () => number;
type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number, c: Palette, u: number, rand: Rand) => void;

export type Pattern = {
  id: string;
  name: string;
  collection: Collection;
  palette: string;     // default palette name
  fixed?: boolean;     // text layouts: size and rotation don't apply
  draw: Draw;
};

// Small seeded random generator, so "random" patterns look the same every time.
function seeded(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const circle = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string) => {
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2); ctx.fill();
};

// Calls fn for each cell of a grid covering the area, with every other row offset when asked.
function grid(w: number, h: number, size: number, offset: boolean, fn: (x: number, y: number, row: number, col: number) => void) {
  for (let row = -1; row * size < h + size; row += 1) {
    for (let col = -1; col * size < w + size; col += 1) {
      fn(col * size + size / 2 + (offset && row % 2 ? size / 2 : 0), row * size + size / 2, row, col);
    }
  }
}

function leafPath(ctx: CanvasRenderingContext2D, length: number, width: number) {
  ctx.beginPath();
  ctx.moveTo(0, -length / 2);
  ctx.quadraticCurveTo(width, 0, 0, length / 2);
  ctx.quadraticCurveTo(-width, 0, 0, -length / 2);
}

// Verse layouts for the Faith collection: King James Version, which is public domain.
function verse(text: string, reference: string): Draw {
  return (ctx, w, h, c) => {
    const m = Math.min(w, h);
    ctx.strokeStyle = c[2];
    ctx.lineWidth = m * 0.012;
    ctx.strokeRect(m * 0.05, m * 0.05, w - m * 0.1, h - m * 0.1);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const maxWidth = w * 0.78;
    let size = m * 0.13;
    let lines: string[] = [];
    for (; size > 8; size *= 0.92) {
      ctx.font = `italic ${size}px Georgia, serif`;
      lines = [];
      let line = '';
      text.split(' ').forEach((word) => {
        const next = line ? `${line} ${word}` : word;
        if (ctx.measureText(next).width > maxWidth && line) { lines.push(line); line = word; } else line = next;
      });
      lines.push(line);
      if (lines.length * size * 1.35 + size * 1.4 < h * 0.7) break;
    }
    ctx.fillStyle = c[1];
    const top = h / 2 - (lines.length * size * 1.35 + size * 0.9) / 2 + size * 0.6;
    lines.forEach((line, index) => ctx.fillText(line, w / 2, top + index * size * 1.35));
    ctx.fillStyle = c[2];
    ctx.font = `${size * 0.55}px Georgia, serif`;
    ctx.fillText(reference, w / 2, top + lines.length * size * 1.35 + size * 0.2);
  };
}

export const PATTERNS: Pattern[] = [
  // Ankara-inspired: original samples in the spirit of wax-print fabric, not copies of real fabrics.
  { id: 'ankara-diamond', name: 'Diamond', collection: 'Ankara', palette: 'Lagos sunset', draw: (ctx, w, h, c, u) => {
    grid(w, h, u, false, (x, y, row, col) => {
      const a = c[1 + ((row * 2 + col) % 4 + 4) % 4];
      const b = c[1 + ((row + col * 3 + 2) % 4 + 4) % 4];
      if ((row + col) % 2 === 0) {
        circle(ctx, x, y, u * 0.42, a); circle(ctx, x, y, u * 0.26, c[0]); circle(ctx, x, y, u * 0.13, b);
      } else {
        ctx.fillStyle = a;
        ctx.beginPath(); ctx.moveTo(x, y - u * 0.45); ctx.lineTo(x + u * 0.45, y); ctx.lineTo(x, y + u * 0.45); ctx.lineTo(x - u * 0.45, y); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = b; ctx.lineWidth = u * 0.07; ctx.stroke();
      }
    });
  } },
  { id: 'ankara-sunburst', name: 'Sunburst', collection: 'Ankara', palette: 'Lagos sunset', draw: (ctx, w, h, c, u) => {
    const s = u * 1.7;
    grid(w, h, s, true, (x, y, row, col) => {
      const k = ((row + col) % 2 + 2) % 2;
      circle(ctx, x, y, s * 0.46, c[1 + k]);
      ctx.fillStyle = c[3 - k];
      for (let i = 0; i < 12; i += 1) {
        const a = i * Math.PI / 6;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a - 0.12) * s * 0.18, y + Math.sin(a - 0.12) * s * 0.18);
        ctx.lineTo(x + Math.cos(a) * s * 0.42, y + Math.sin(a) * s * 0.42);
        ctx.lineTo(x + Math.cos(a + 0.12) * s * 0.18, y + Math.sin(a + 0.12) * s * 0.18);
        ctx.fill();
      }
      circle(ctx, x, y, s * 0.17, c[4]);
      circle(ctx, x, y, s * 0.07, c[0]);
    });
  } },
  { id: 'ankara-waves', name: 'Waves', collection: 'Ankara', palette: 'Indigo', draw: (ctx, w, h, c, u) => {
    const r = u * 0.6;
    for (let row = -1, y = -r; y < h + r * 2; row += 1, y += r * 0.9) {
      for (let x = (row % 2) * r - r; x < w + r * 2; x += r * 2) {
        [1, 0.72, 0.45, 0.2].forEach((f, i) => circle(ctx, x, y, r * f, c[1 + ((i + row) % 4 + 4) % 4]));
      }
    }
  } },
  { id: 'ankara-stripe', name: 'Bold stripe', collection: 'Ankara', palette: 'Lagos sunset', draw: (ctx, w, h, c, u) => {
    const band = u * 1.2;
    for (let i = 0, y = 0; y < h; i += 1, y += band) {
      ctx.fillStyle = c[1 + i % 4];
      ctx.fillRect(0, y, w, band);
      ctx.strokeStyle = c[1 + (i + 2) % 4];
      ctx.lineWidth = u * 0.12;
      ctx.beginPath();
      for (let x = 0, n = 0; x <= w + u; x += u * 0.5, n += 1) ctx.lineTo(x, y + band * (n % 2 ? 0.3 : 0.7));
      ctx.stroke();
      for (let x = u * 0.25; x < w; x += u) circle(ctx, x, y + band * 0.5, u * 0.07, c[0]);
    }
  } },
  { id: 'ankara-medallion', name: 'Medallion', collection: 'Ankara', palette: 'Hibiscus', draw: (ctx, w, h, c, u) => {
    const s = u * 1.8;
    grid(w, h, s, false, (x, y, row, col) => {
      ctx.save(); ctx.translate(x, y);
      for (let i = 0; i < 8; i += 1) {
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = c[1 + (i % 2)];
        ctx.beginPath(); ctx.ellipse(0, -s * 0.24, s * 0.1, s * 0.2, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      circle(ctx, x, y, s * 0.14, c[3]);
      circle(ctx, x, y, s * 0.06, c[4]);
      ctx.fillStyle = c[4 - ((row + col) % 2 + 2) % 2];
      ctx.beginPath(); ctx.moveTo(x + s / 2, y + s / 2 - s * 0.1); ctx.lineTo(x + s / 2 + s * 0.1, y + s / 2); ctx.lineTo(x + s / 2, y + s / 2 + s * 0.1); ctx.lineTo(x + s / 2 - s * 0.1, y + s / 2); ctx.fill();
    });
  } },

  { id: 'abstract-shapes', name: 'Soft shapes', collection: 'Abstract', palette: 'Earth', draw: (ctx, w, h, c, u) => {
    const s = u * 2.4;
    let n = 0;
    ctx.globalAlpha = 0.85;
    for (let y = s * 0.3; y < h + s; y += s * 0.9) {
      for (let x = (n % 2) * s * 0.5; x < w + s; x += s) {
        n += 1;
        ctx.fillStyle = c[1 + n % 4];
        ctx.beginPath(); ctx.ellipse(x, y, s * (0.35 + (n % 3) * 0.08), s * (0.26 + (n % 4) * 0.05), n, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  } },
  { id: 'abstract-lines', name: 'Line art', collection: 'Abstract', palette: 'Ink', draw: (ctx, w, h, c, u) => {
    ctx.lineWidth = u * 0.07;
    ctx.lineCap = 'round';
    for (let i = 0, y = 0; y < h + u; i += 1, y += u * 0.45) {
      ctx.strokeStyle = c[1 + i % 4];
      ctx.beginPath();
      for (let x = 0; x <= w; x += 6) ctx.lineTo(x, y + Math.sin(x / u * 1.3 + i * 0.7) * u * 0.25);
      ctx.stroke();
    }
  } },
  { id: 'abstract-terrazzo', name: 'Terrazzo', collection: 'Abstract', palette: 'Earth', draw: (ctx, w, h, c, u, rand) => {
    const count = Math.round(w * h / (u * u) * 2.2);
    for (let i = 0; i < count; i += 1) {
      const x = rand() * w; const y = rand() * h; const r = u * (0.08 + rand() * 0.22); const sides = 3 + Math.floor(rand() * 4); const turn = rand() * 6;
      ctx.fillStyle = c[1 + Math.floor(rand() * 4)];
      ctx.beginPath();
      for (let k = 0; k < sides; k += 1) { const a = turn + k / sides * Math.PI * 2; const rr = r * (0.7 + rand() * 0.5); ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill();
    }
  } },
  { id: 'abstract-brush', name: 'Brush strokes', collection: 'Abstract', palette: 'Berry', draw: (ctx, w, h, c, u, rand) => {
    ctx.lineCap = 'round';
    const count = Math.round(w * h / (u * u) * 0.35);
    for (let i = 0; i < count; i += 1) {
      const x = rand() * w; const y = rand() * h; const len = u * (0.8 + rand() * 1.4); const a = rand() * Math.PI;
      ctx.strokeStyle = c[1 + i % 4];
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = u * (0.18 + rand() * 0.2);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + Math.cos(a + 0.8) * len * 0.6, y + Math.sin(a + 0.8) * len * 0.6, x + Math.cos(a) * len, y + Math.sin(a) * len);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } },

  { id: 'fruit-citrus', name: 'Citrus slices', collection: 'Fruit', palette: 'Citrus', draw: (ctx, w, h, c, u) => {
    const s = u * 1.5;
    grid(w, h, s, true, (x, y, row, col) => {
      const k = ((row + col) % 3 + 3) % 3;
      const r = s * 0.36;
      circle(ctx, x, y, r, c[1 + k]); circle(ctx, x, y, r * 0.86, c[0]); circle(ctx, x, y, r * 0.8, c[2 + (k % 2)]);
      ctx.strokeStyle = c[0]; ctx.lineWidth = r * 0.06;
      for (let i = 0; i < 8; i += 1) { const a = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); ctx.stroke(); }
      circle(ctx, x + s / 2, y + s / 2, s * 0.07, c[4]);
    });
  } },
  { id: 'fruit-berries', name: 'Berries', collection: 'Fruit', palette: 'Berry', draw: (ctx, w, h, c, u) => {
    const s = u * 1.4;
    grid(w, h, s, true, (x, y, row, col) => {
      if (((row + col) % 2 + 2) % 2 === 0) {
        ctx.fillStyle = c[3];
        ctx.beginPath(); ctx.moveTo(x, y + s * 0.32); ctx.bezierCurveTo(x - s * 0.42, y, x - s * 0.25, y - s * 0.3, x, y - s * 0.18); ctx.bezierCurveTo(x + s * 0.25, y - s * 0.3, x + s * 0.42, y, x, y + s * 0.32); ctx.fill();
        ctx.fillStyle = c[0];
        for (let i = 0; i < 6; i += 1) circle(ctx, x + Math.cos(i * 2.4) * s * 0.12, y + Math.sin(i * 2.4) * s * 0.08, s * 0.018, c[0]);
        ctx.fillStyle = '#4f8a3a';
        for (let i = -1; i <= 1; i += 1) { ctx.save(); ctx.translate(x + i * s * 0.08, y - s * 0.2); ctx.rotate(i * 0.7); leafPath(ctx, s * 0.16, s * 0.08); ctx.fill(); ctx.restore(); }
      } else {
        [[0, 0], [s * 0.14, s * 0.1], [-s * 0.13, s * 0.11]].forEach(([dx, dy]) => { circle(ctx, x + dx, y + dy, s * 0.11, c[1]); circle(ctx, x + dx, y + dy - s * 0.05, s * 0.025, c[4]); });
      }
    });
  } },
  { id: 'fruit-tropical', name: 'Tropical', collection: 'Fruit', palette: 'Matcha', draw: (ctx, w, h, c, u, rand) => {
    const s = u * 2;
    grid(w, h, s, true, (x, y) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rand() * Math.PI * 2);
      ctx.fillStyle = c[1]; leafPath(ctx, s * 0.8, s * 0.35); ctx.fill();
      ctx.strokeStyle = c[3]; ctx.lineWidth = s * 0.02;
      ctx.beginPath(); ctx.moveTo(0, -s * 0.38); ctx.lineTo(0, s * 0.38); ctx.stroke();
      for (let i = -3; i <= 3; i += 1) { ctx.beginPath(); ctx.moveTo(0, i * s * 0.09); ctx.lineTo(s * 0.16, i * s * 0.09 - s * 0.06); ctx.moveTo(0, i * s * 0.09); ctx.lineTo(-s * 0.16, i * s * 0.09 - s * 0.06); ctx.stroke(); }
      ctx.restore();
      circle(ctx, x + s * 0.45, y + s * 0.4, s * 0.13, '#f2a33a');
      circle(ctx, x + s * 0.42, y + s * 0.36, s * 0.035, '#fbe3b0');
    });
  } },
  { id: 'fruit-splash', name: 'Smoothie splash', collection: 'Fruit', palette: 'Hibiscus', draw: (ctx, w, h, c, u, rand) => {
    const s = u * 1.8;
    grid(w, h, s, true, (x, y, row, col) => {
      const colour = c[1 + ((row + col) % 4 + 4) % 4];
      const r = s * (0.2 + rand() * 0.12);
      circle(ctx, x, y, r, colour);
      ctx.fillStyle = colour;
      for (let i = 0; i < 3; i += 1) {
        const dx = (i - 1) * r * 0.6; const len = r * (0.6 + rand());
        ctx.fillRect(x + dx - r * 0.11, y, r * 0.22, len);
        circle(ctx, x + dx, y + len, r * 0.16, colour);
      }
      for (let i = 0; i < 5; i += 1) circle(ctx, x + (rand() - 0.5) * s * 0.9, y + (rand() - 0.5) * s * 0.9, s * 0.025, colour);
    });
  } },

  { id: 'tea-leaves', name: 'Tea leaves', collection: 'Tea & botanicals', palette: 'Matcha', draw: (ctx, w, h, c, u) => {
    const s = u * 1.1;
    grid(w, h, s, true, (x, y, row, col) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate((row * 0.9 + col * 1.7) % 6.28);
      ctx.fillStyle = c[1 + ((row + col) % 3 + 3) % 3]; leafPath(ctx, s * 0.8, s * 0.32); ctx.fill();
      ctx.strokeStyle = c[0]; ctx.lineWidth = s * 0.03; ctx.beginPath(); ctx.moveTo(0, -s * 0.35); ctx.lineTo(0, s * 0.35); ctx.stroke();
      ctx.restore();
    });
  } },
  { id: 'tea-hibiscus', name: 'Hibiscus', collection: 'Tea & botanicals', palette: 'Hibiscus', draw: (ctx, w, h, c, u) => {
    const s = u * 1.6;
    grid(w, h, s, true, (x, y, row, col) => {
      const k = ((row + col) % 2 + 2) % 2;
      ctx.save(); ctx.translate(x, y); ctx.rotate(row + col);
      for (let i = 0; i < 5; i += 1) { ctx.rotate(Math.PI * 2 / 5); circle(ctx, 0, -s * 0.17, s * 0.16, c[1 + k]); }
      ctx.restore();
      circle(ctx, x, y, s * 0.08, c[4]);
      circle(ctx, x, y, s * 0.035, c[3]);
    });
  } },
  { id: 'tea-steam', name: 'Cups & steam', collection: 'Tea & botanicals', palette: 'Earth', draw: (ctx, w, h, c, u) => {
    const s = u * 1.5;
    grid(w, h, s, true, (x, y, row, col) => {
      const colour = c[1 + ((row + col) % 4 + 4) % 4];
      ctx.fillStyle = colour;
      ctx.beginPath(); ctx.moveTo(x - s * 0.2, y); ctx.lineTo(x + s * 0.2, y); ctx.lineTo(x + s * 0.15, y + s * 0.25); ctx.lineTo(x - s * 0.15, y + s * 0.25); ctx.fill();
      ctx.strokeStyle = colour; ctx.lineWidth = s * 0.04;
      ctx.beginPath(); ctx.arc(x + s * 0.22, y + s * 0.1, s * 0.07, -Math.PI / 2, Math.PI / 2); ctx.stroke();
      ctx.lineCap = 'round';
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        for (let t = 0; t <= 1; t += 0.1) ctx.lineTo(x + i * s * 0.1 + Math.sin(t * 6) * s * 0.03, y - s * 0.05 - t * s * 0.25);
        ctx.stroke();
      }
    });
  } },

  { id: 'faith-118', name: 'Psalm 118:24', collection: 'Faith', palette: 'Midnight gold', fixed: true, draw: verse('This is the day which the LORD hath made; we will rejoice and be glad in it.', 'PSALM 118:24') },
  { id: 'faith-23', name: 'Psalm 23:1', collection: 'Faith', palette: 'Midnight gold', fixed: true, draw: verse('The LORD is my shepherd; I shall not want.', 'PSALM 23:1') },
  { id: 'faith-46', name: 'Psalm 46:10', collection: 'Faith', palette: 'Matcha', fixed: true, draw: verse('Be still, and know that I am God.', 'PSALM 46:10') },

  { id: 'geo-checks', name: 'Checks', collection: 'Geometric', palette: 'Ink', draw: (ctx, w, h, c, u) => {
    grid(w, h, u, false, (x, y, row, col) => {
      if (((row + col) % 2 + 2) % 2) { ctx.fillStyle = c[1]; ctx.fillRect(x - u / 2, y - u / 2, u, u); }
      circle(ctx, x + u / 2, y + u / 2, u * 0.12, c[4]);
    });
  } },
  { id: 'geo-arches', name: 'Arches', collection: 'Geometric', palette: 'Earth', draw: (ctx, w, h, c, u) => {
    const s = u * 1.4;
    for (let row = 0, y = s; y < h + s; row += 1, y += s * 0.75) {
      for (let x = (row % 2) * s / 2 - s; x < w + s; x += s) {
        [0.5, 0.36, 0.22].forEach((f, i) => { ctx.fillStyle = c[1 + (i + row) % 4]; ctx.beginPath(); ctx.arc(x, y, s * f, Math.PI, 0); ctx.fill(); });
      }
    }
  } },
  { id: 'geo-triangles', name: 'Triangles', collection: 'Geometric', palette: 'Indigo', draw: (ctx, w, h, c, u) => {
    for (let row = 0, y = 0; y < h + u; row += 1, y += u) {
      for (let col = 0, x = -u; x < w + u; col += 1, x += u / 2) {
        const up = (row + col) % 2 === 0;
        ctx.fillStyle = c[1 + (row * 3 + col) % 4];
        ctx.beginPath(); ctx.moveTo(x, up ? y + u : y); ctx.lineTo(x + u / 2, up ? y : y + u); ctx.lineTo(x + u, up ? y + u : y); ctx.fill();
      }
    }
  } },

  // Placeholder until a photo is added; the photo itself is drawn by the renderer.
  { id: 'photo', name: 'Your photo', collection: 'Your photo', palette: 'Ink', draw: (ctx, w, h, c) => {
    ctx.fillStyle = c[3];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${Math.min(w, h) * 0.06}px 'DM Sans', sans-serif`;
    ctx.fillText('Add a photo below', w / 2, h / 2);
  } },
];

export const patternById = (id: string) => PATTERNS.find((pattern) => pattern.id === id) || PATTERNS[0];
export const paletteByName = (name: string) => (PALETTES.find((palette) => palette.name === name) || PALETTES[0]).colours;

const imageCache = new Map<string, HTMLImageElement>();

// Fills the area with a pattern. `scale` makes it bigger or smaller; `rotation` is in degrees.
export function paintPattern(ctx: CanvasRenderingContext2D, w: number, h: number, id: string, colours: Palette, scale = 1, rotation = 0, onImage?: () => void) {
  const pattern = patternById(id);
  const src = PATTERN_IMAGES[pattern.id];
  if (src) {
    const image = imageCache.get(src);
    if (image) {
      const k = Math.max(w / image.width, h / image.height);
      ctx.drawImage(image, (w - image.width * k) / 2, (h - image.height * k) / 2, image.width * k, image.height * k);
      return;
    }
    const loading = new Image();
    loading.onload = () => { imageCache.set(src, loading); onImage?.(); };
    loading.src = src;
  }
  ctx.save();
  ctx.fillStyle = colours[0];
  ctx.fillRect(0, 0, w, h);
  const unit = Math.max(w, h) / 12 * scale;
  const rand = seeded([...pattern.id].reduce((sum, ch) => sum * 31 + ch.charCodeAt(0), 7));
  if (!pattern.fixed && rotation % 360) {
    const d = Math.hypot(w, h);
    ctx.translate(w / 2, h / 2);
    ctx.rotate(rotation * Math.PI / 180);
    ctx.translate(-d / 2, -d / 2);
    pattern.draw(ctx, d, d, colours, unit, rand);
  } else pattern.draw(ctx, w, h, colours, pattern.fixed ? unit : unit, rand);
  ctx.restore();
}
