// Stickers for the design studio, drawn in code. Each draws centred on (0, 0) inside a box of
// the given size.

type Sticker = { id: string; name: string; draw: (ctx: CanvasRenderingContext2D, s: number) => void };

const circle = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string) => {
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
};
const leaf = (ctx: CanvasRenderingContext2D, length: number, width: number) => {
  ctx.beginPath();
  ctx.moveTo(0, -length / 2);
  ctx.quadraticCurveTo(width, 0, 0, length / 2);
  ctx.quadraticCurveTo(-width, 0, 0, -length / 2);
};

export const STICKERS: Sticker[] = [
  { id: 'lemon', name: 'Lemon slice', draw: (ctx, s) => {
    circle(ctx, 0, 0, s * 0.48, '#e0b41a'); circle(ctx, 0, 0, s * 0.42, '#fff6cf'); circle(ctx, 0, 0, s * 0.38, '#f7d84a');
    ctx.strokeStyle = '#fff6cf'; ctx.lineWidth = s * 0.03;
    for (let i = 0; i < 8; i += 1) { const a = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * s * 0.38, Math.sin(a) * s * 0.38); ctx.stroke(); }
  } },
  { id: 'orange', name: 'Orange', draw: (ctx, s) => {
    circle(ctx, 0, s * 0.04, s * 0.42, '#f28c1e'); circle(ctx, -s * 0.13, -s * 0.08, s * 0.08, '#f8b25e');
    ctx.save(); ctx.translate(s * 0.1, -s * 0.38); ctx.rotate(0.8); ctx.fillStyle = '#4f8a3a'; leaf(ctx, s * 0.24, s * 0.12); ctx.fill(); ctx.restore();
  } },
  { id: 'strawberry', name: 'Strawberry', draw: (ctx, s) => {
    ctx.fillStyle = '#e0384f';
    ctx.beginPath(); ctx.moveTo(0, s * 0.46); ctx.bezierCurveTo(-s * 0.5, s * 0.05, -s * 0.36, -s * 0.36, 0, -s * 0.26); ctx.bezierCurveTo(s * 0.36, -s * 0.36, s * 0.5, s * 0.05, 0, s * 0.46); ctx.fill();
    for (let i = 0; i < 9; i += 1) circle(ctx, Math.cos(i * 2.4) * s * 0.2 * (i % 3 + 1) / 3, Math.sin(i * 2.4) * s * 0.15 + s * 0.05, s * 0.022, '#fde7a8');
    ctx.fillStyle = '#4f8a3a';
    for (let i = -2; i <= 2; i += 1) { ctx.save(); ctx.translate(i * s * 0.07, -s * 0.3); ctx.rotate(i * 0.55); leaf(ctx, s * 0.24, s * 0.1); ctx.fill(); ctx.restore(); }
  } },
  { id: 'blueberries', name: 'Blueberries', draw: (ctx, s) => {
    [[-0.15, 0.08], [0.16, 0.1], [0, -0.14]].forEach(([x, y]) => { circle(ctx, x * s, y * s, s * 0.2, '#3d4f9e'); circle(ctx, x * s, (y - 0.1) * s, s * 0.04, '#26305e'); circle(ctx, (x - 0.07) * s, (y + 0.04) * s, s * 0.04, '#7d8fd6'); });
  } },
  { id: 'banana', name: 'Banana', draw: (ctx, s) => {
    ctx.fillStyle = '#f5cf3b';
    ctx.beginPath(); ctx.moveTo(-s * 0.44, -s * 0.1); ctx.quadraticCurveTo(0, s * 0.55, s * 0.44, -s * 0.2); ctx.quadraticCurveTo(0, s * 0.25, -s * 0.44, -s * 0.1); ctx.fill();
    circle(ctx, s * 0.44, -s * 0.2, s * 0.04, '#6b4a1f');
  } },
  { id: 'leaf', name: 'Leaf', draw: (ctx, s) => {
    ctx.save(); ctx.rotate(0.5); ctx.fillStyle = '#5f8f4a'; leaf(ctx, s * 0.92, s * 0.42); ctx.fill();
    ctx.strokeStyle = '#d4e6c3'; ctx.lineWidth = s * 0.03; ctx.beginPath(); ctx.moveTo(0, -s * 0.42); ctx.lineTo(0, s * 0.42); ctx.stroke(); ctx.restore();
  } },
  { id: 'hibiscus', name: 'Hibiscus', draw: (ctx, s) => {
    for (let i = 0; i < 5; i += 1) { const a = i * Math.PI * 2 / 5; circle(ctx, Math.cos(a) * s * 0.2, Math.sin(a) * s * 0.2, s * 0.2, '#d6336c'); }
    circle(ctx, 0, 0, s * 0.1, '#8f1d45'); circle(ctx, 0, 0, s * 0.04, '#f7d84a');
  } },
  { id: 'teacup', name: 'Teacup', draw: (ctx, s) => {
    ctx.fillStyle = '#f7f2e6'; ctx.strokeStyle = '#a76b4e'; ctx.lineWidth = s * 0.04;
    ctx.beginPath(); ctx.moveTo(-s * 0.32, -s * 0.05); ctx.lineTo(s * 0.32, -s * 0.05); ctx.quadraticCurveTo(s * 0.3, s * 0.35, 0, s * 0.35); ctx.quadraticCurveTo(-s * 0.3, s * 0.35, -s * 0.32, -s * 0.05); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(s * 0.34, s * 0.1, s * 0.09, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    ctx.lineCap = 'round';
    [-0.1, 0.1].forEach((x) => { ctx.beginPath(); for (let t = 0; t <= 1; t += 0.1) ctx.lineTo(x * s + Math.sin(t * 6) * s * 0.03, -s * 0.12 - t * s * 0.3); ctx.stroke(); });
  } },
  { id: 'smoothie', name: 'Smoothie glass', draw: (ctx, s) => {
    ctx.fillStyle = '#e86a92';
    ctx.beginPath(); ctx.moveTo(-s * 0.24, -s * 0.2); ctx.lineTo(s * 0.24, -s * 0.2); ctx.lineTo(s * 0.18, s * 0.45); ctx.lineTo(-s * 0.18, s * 0.45); ctx.fill();
    ctx.fillStyle = '#fbe0ea'; ctx.fillRect(-s * 0.24, -s * 0.24, s * 0.48, s * 0.08);
    ctx.strokeStyle = '#26305e'; ctx.lineWidth = s * 0.04; ctx.beginPath(); ctx.moveTo(s * 0.05, -s * 0.2); ctx.lineTo(s * 0.2, -s * 0.48); ctx.stroke();
    circle(ctx, -s * 0.12, -s * 0.28, s * 0.08, '#e0384f');
  } },
  { id: 'heart', name: 'Heart', draw: (ctx, s) => {
    ctx.fillStyle = '#e0475b';
    ctx.beginPath(); ctx.moveTo(0, s * 0.4); ctx.bezierCurveTo(-s * 0.55, 0, -s * 0.3, -s * 0.45, 0, -s * 0.18); ctx.bezierCurveTo(s * 0.3, -s * 0.45, s * 0.55, 0, 0, s * 0.4); ctx.fill();
  } },
  { id: 'star', name: 'Star', draw: (ctx, s) => {
    ctx.fillStyle = '#f2b705';
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) { const r = i % 2 ? s * 0.2 : s * 0.46; const a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.fill();
  } },
  { id: 'sun', name: 'Sun', draw: (ctx, s) => {
    ctx.fillStyle = '#f2a33a';
    for (let i = 0; i < 12; i += 1) { ctx.save(); ctx.rotate(i * Math.PI / 6); ctx.fillRect(-s * 0.03, -s * 0.48, s * 0.06, s * 0.14); ctx.restore(); }
    circle(ctx, 0, 0, s * 0.28, '#f7c948');
  } },
  { id: 'cross', name: 'Cross', draw: (ctx, s) => {
    ctx.fillStyle = '#d8b56a';
    ctx.fillRect(-s * 0.07, -s * 0.45, s * 0.14, s * 0.9);
    ctx.fillRect(-s * 0.3, -s * 0.22, s * 0.6, s * 0.14);
  } },
  { id: 'sparkle', name: 'Sparkle', draw: (ctx, s) => {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#d8b56a';
    ctx.lineWidth = s * 0.03;
    ctx.beginPath(); ctx.moveTo(0, -s * 0.46); ctx.quadraticCurveTo(0, 0, s * 0.46, 0); ctx.quadraticCurveTo(0, 0, 0, s * 0.46); ctx.quadraticCurveTo(0, 0, -s * 0.46, 0); ctx.quadraticCurveTo(0, 0, 0, -s * 0.46); ctx.fill(); ctx.stroke();
  } },
];

export const stickerById = (id: string) => STICKERS.find((sticker) => sticker.id === id) || STICKERS[0];
