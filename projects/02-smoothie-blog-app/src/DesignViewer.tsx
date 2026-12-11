import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { PRINT_AREAS, renderDesign, type DesignSpec } from './studio/designSpec';
import type { PreviewKind } from '../content/shop-catalog';

type Props = { kind: PreviewKind; spec: DesignSpec; description: string; blankColour?: string; onUnavailable: () => void };

const LABELS: Record<PreviewKind, string> = { tumbler: 'tumbler', 'insulated-cup': 'insulated steel cup', 'plastic-cup': 'insulated plastic cup', 'cutting-board': 'cutting board', 'phone-case': 'phone case', canvas: 'canvas print', book: 'recipe book', mug: 'mug', coasters: 'coaster set', 'recipe-deck': 'recipe deck', apron: 'apron', tshirt: 'T-shirt' };

// Preview colours for blank choices such as "Shirt colour".
export const BLANK_COLOURS: Record<string, string> = { White: '#f7f6f2', Cream: '#efe4cc', Sage: '#9fae93', Black: '#23262a' };

type Built = {
  canvas: HTMLCanvasElement;
  camera: [number, number, number];
  target: [number, number, number];
  polar: [number, number];
  spin: 'orbit' | 'sway';
  blank?: THREE.MeshStandardMaterial; // recoloured when a blank colour is chosen
  overlay?: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; // drawn over the design
};

// The recipe book's title panel, drawn over the cover design.
function bookTitle(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = 'rgba(251, 248, 240, 0.94)';
  ctx.fillRect(w * 0.1, h * 0.3, w * 0.8, h * 0.3);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#8b9486';
  ctx.font = `${h * 0.026}px monospace`;
  ctx.fillText('THE SJT RECIPE BOOK', w / 2, h * 0.36);
  ctx.fillStyle = '#354239';
  ctx.font = `600 ${h * 0.058}px Georgia, serif`;
  ctx.fillText('Smoothies, Juices', w / 2, h * 0.44);
  ctx.fillText('& Tea', w / 2, h * 0.51);
  ctx.fillStyle = '#a76b4e';
  ctx.font = `italic ${h * 0.026}px Georgia, serif`;
  ctx.fillText('stories and recipes for the daily sip', w / 2, h * 0.565);
}

// Builds a product model into `group`, using `printed` for the print area. Proportions are
// approximate until the print partner's templates and samples arrive.
function buildModel(kind: PreviewKind, group: THREE.Group, printed: THREE.MeshStandardMaterial, track: (g: THREE.BufferGeometry) => THREE.BufferGeometry): Built {
  // The print area, sized for this product (see PRINT_AREAS).
  const canvas = document.createElement('canvas');
  canvas.width = PRINT_AREAS[kind].w;
  canvas.height = PRINT_AREAS[kind].h;
  const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], y = 0) => {
    const item = new THREE.Mesh(track(geometry), material);
    item.position.y = y;
    group.add(item);
    return item;
  };
  const matte = (color: string, roughness = 0.6, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });

  if (kind === 'tumbler' || kind === 'insulated-cup') {
    const steel = matte('#c9ccc8', 0.3, 0.85);
    const height = 2.9;
    if (kind === 'tumbler') {
      // Printed 20oz tumbler: the print covers the body; dark press-on lid and a straw.
      printed.roughness = 0.42;
      mesh(new THREE.CylinderGeometry(0.88, 0.7, height, 128, 1, true, Math.PI), printed, 0.1);
      mesh(new THREE.CircleGeometry(0.7, 96), steel, -1.35).rotation.x = Math.PI / 2;
      mesh(new THREE.CylinderGeometry(0.86, 0.9, 0.28, 96), matte('#2d332f', 0.5), 1.69);
      mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.2, 24), matte('#d9dcd6', 0.35, 0.2), 2.3).position.x = 0.25;
    } else {
      // Insulated steel cup: tapered body, bare steel base and rim, clear lid with a slider.
      printed.roughness = 0.35;
      printed.metalness = 0.25;
      mesh(new THREE.CylinderGeometry(0.88, 0.74, height, 128, 1, true, Math.PI), printed, 0.1);
      mesh(new THREE.CylinderGeometry(0.74, 0.7, 0.24, 96), steel, -1.47);
      mesh(new THREE.CylinderGeometry(0.9, 0.88, 0.14, 96), steel, 1.62);
      mesh(new THREE.CylinderGeometry(0.86, 0.9, 0.16, 96), new THREE.MeshStandardMaterial({ color: '#dfe6e6', roughness: 0.15, transparent: true, opacity: 0.75 }), 1.77);
      const slider = mesh(new THREE.BoxGeometry(0.62, 0.07, 0.26), matte('#2d332f', 0.5), 1.88);
      slider.position.z = 0.45;
    }
    return { canvas, camera: [0, 0.6, 9], target: [0, 0.25, 0], polar: [0.3, 0.62], spin: 'orbit' };
  }

  if (kind === 'canvas' || kind === 'book') {
    // Canvas print: a deep frame with the design on the front and wrapped edges.
    // Recipe book: a hardback with the design on the cover, a cream page block and a title label.
    const isBook = kind === 'book';
    const [w, h, d] = isBook ? [2.6, 3.6, 0.55] : [3.2, 4, 0.22];
    const edge = isBook ? matte('#f4ecda', 0.9) : printed;
    const back = matte(isBook ? '#3a4a3c' : '#d8cdb5', 0.8);
    const spine = isBook ? new THREE.MeshStandardMaterial({ color: '#3a4a3c', roughness: 0.6 }) : printed;
    mesh(new THREE.BoxGeometry(w, h, d), [edge, spine, edge, edge, printed, back]);
    printed.roughness = isBook ? 0.5 : 0.85;
    return { canvas, camera: isBook ? [0, 0.3, 9.5] : [0, 0.2, 10.5], target: [0, 0, 0], polar: [0.38, 0.6], spin: 'sway', overlay: isBook ? bookTitle : undefined };
  }

  if (kind === 'plastic-cup') {
    // Double-wall plastic cup: the print sits between a clear outer wall and the inner cup,
    // with a coloured screw lid and a thick reusable straw.
    printed.roughness = 0.5;
    const height = 2.7;
    mesh(new THREE.CylinderGeometry(0.84, 0.68, height - 0.3, 128, 1, true, Math.PI), printed, 0.05);
    const clear = new THREE.MeshStandardMaterial({ color: '#f4f8f7', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false });
    mesh(new THREE.CylinderGeometry(0.89, 0.72, height, 128, 1, true), clear, 0.05);
    mesh(new THREE.CylinderGeometry(0.72, 0.7, 0.14, 96), new THREE.MeshStandardMaterial({ color: '#e9efee', roughness: 0.1, transparent: true, opacity: 0.6 }), -1.27);
    mesh(new THREE.CylinderGeometry(0.88, 0.92, 0.3, 96), matte('#5f7a63', 0.45), 1.55);
    mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.3, 24), new THREE.MeshStandardMaterial({ color: '#a9c3ae', roughness: 0.2, transparent: true, opacity: 0.85 }), 2.2).position.x = 0.22;
    return { canvas, camera: [0, 0.6, 8.6], target: [0, 0.25, 0], polar: [0.3, 0.62], spin: 'orbit' };
  }

  if (kind === 'cutting-board') {
    // A rectangular board lying on the counter, printed across the top, on four small feet.
    printed.roughness = 0.18;
    const edge = matte('#dfe5e1', 0.2);
    const board = mesh(new THREE.BoxGeometry(3.4, 0.1, 2.43), [edge, edge, printed, edge, edge, edge]);
    board.position.y = 0.08;
    const foot = matte('#2d332f', 0.8);
    [[-1.5, -1.0], [1.5, -1.0], [-1.5, 1.0], [1.5, 1.0]].forEach(([x, z]) => { mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 24), foot, 0).position.set(x, 0, z); });
    return { canvas, camera: [0, 4.4, 5.4], target: [0, 0, 0.1], polar: [0.14, 0.4], spin: 'sway' };
  }

  if (kind === 'mug') {
    printed.roughness = 0.28;
    const glaze = matte('#fbfaf6', 0.25);
    const height = 2.1;
    const radius = 1;
    mesh(new THREE.CylinderGeometry(radius, radius, height, 128, 1, true, Math.PI), printed);
    mesh(new THREE.CylinderGeometry(radius * 0.93, radius * 0.93, height, 96, 1, true), new THREE.MeshStandardMaterial({ color: '#fbfaf6', roughness: 0.25, side: THREE.BackSide }));
    mesh(new THREE.CircleGeometry(radius * 0.93, 96), glaze, -height / 2 + 0.12).rotation.x = -Math.PI / 2;
    mesh(new THREE.CircleGeometry(radius, 96), glaze, -height / 2).rotation.x = Math.PI / 2;
    mesh(new THREE.TorusGeometry(radius * 0.965, 0.035, 12, 128), glaze, height / 2).rotation.x = Math.PI / 2;
    const handle = mesh(new THREE.TorusGeometry(0.52, 0.11, 20, 64, Math.PI), glaze);
    handle.rotation.z = -Math.PI / 2;
    handle.position.x = radius - 0.02;
    return { canvas, camera: [0, 0.8, 7.2], target: [0, 0, 0], polar: [0.3, 0.62], spin: 'orbit' };
  }

  if (kind === 'coasters') {
    // A set of four round coasters on the table, each turned so the pattern varies.
    printed.roughness = 0.35;
    const cork = matte('#b98d5f', 0.95);
    [[-1.05, -1.05], [1.05, -1.05], [-1.05, 1.05], [1.05, 1.05]].forEach(([x, z], index) => {
      const coaster = mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.09, 96), [cork, printed, cork]);
      coaster.position.set(x, index === 3 ? 0.1 : 0, z);
      coaster.rotation.y = index * 1.3;
      if (index === 3) coaster.rotation.x = -0.12;
    });
    return { canvas, camera: [0, 5.5, 5.2], target: [0, 0, 0], polar: [0.12, 0.42], spin: 'orbit' };
  }

  if (kind === 'recipe-deck') {
    // A deck of cards standing up, the patterned back facing out, with one recipe card in front.
    const paper = matte('#f6f1e4', 0.85);
    const deck = mesh(new THREE.BoxGeometry(2.5, 3.5, 0.55), [paper, paper, paper, paper, printed, paper]);
    deck.position.set(0.5, 0, -0.35);
    deck.rotation.y = -0.18;
    const front = document.createElement('canvas');
    front.width = 1000;
    front.height = 1400;
    const ctx = front.getContext('2d')!;
    ctx.fillStyle = '#fbf8f0'; ctx.fillRect(0, 0, 1000, 1400);
    ctx.fillStyle = '#9aab87'; ctx.font = '40px monospace'; ctx.fillText('SMOOTHIE · 01', 90, 160);
    ctx.fillStyle = '#354239'; ctx.font = '600 96px Georgia, serif'; ctx.fillText('Sunrise', 90, 290);
    ctx.fillStyle = '#8b9486';
    [380, 460, 540, 620, 760, 840, 920, 1000, 1080].forEach((y, i) => ctx.fillRect(90, y, i % 3 === 2 ? 540 : 800, 22));
    const card = new THREE.CanvasTexture(front);
    card.colorSpace = THREE.SRGBColorSpace;
    const single = mesh(new THREE.BoxGeometry(2.5, 3.5, 0.02), [paper, paper, paper, paper, new THREE.MeshStandardMaterial({ map: card, roughness: 0.85 }), printed]);
    single.position.set(-0.9, -0.15, 0.35);
    single.rotation.set(0, 0.22, 0.1);
    return { canvas, camera: [0, 0.4, 8.6], target: [0, 0, 0], polar: [0.35, 0.6], spin: 'sway' };
  }

  if (kind === 'phone-case') {
    // A phone case seen from the back: rounded shell printed edge to edge, a dark screen on the
    // other side and a raised camera block in the top left.
    printed.roughness = 0.3;
    const w = 1.6;
    const h = 3.2;
    const r = 0.26;
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2 + r, -h / 2);
    shape.lineTo(w / 2 - r, -h / 2);
    shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    shape.lineTo(w / 2, h / 2 - r);
    shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    shape.lineTo(-w / 2 + r, h / 2);
    shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    shape.lineTo(-w / 2, -h / 2 + r);
    shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 4, curveSegments: 16 });
    // Map the print across the back by position, so the design isn't stretched by the curves.
    const position = geometry.attributes.position;
    const uv = geometry.attributes.uv;
    for (let index = 0; index < position.count; index += 1) {
      uv.setXY(index, (position.getX(index) + w / 2) / w, (position.getY(index) + h / 2) / h);
    }
    uv.needsUpdate = true;
    const edge = matte('#2d332f', 0.55);
    // The back is the extrusion's far face (z = depth); the camera looks at it from +z.
    mesh(geometry, [printed, edge]);
    const screen = mesh(new THREE.PlaneGeometry(w - 0.12, h - 0.12), matte('#15191b', 0.3));
    screen.position.z = -0.045;
    screen.rotation.y = Math.PI;
    const block = mesh(new THREE.BoxGeometry(0.62, 0.62, 0.08), matte('#2d332f', 0.4));
    block.position.set(-w / 2 + 0.44, h / 2 - 0.44, 0.24);
    [[-0.13, 0.13], [-0.13, -0.13], [0.13, 0.13]].forEach(([x, y]) => {
      const lens = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 32), matte('#0d1012', 0.15, 0.4));
      lens.rotation.x = Math.PI / 2;
      lens.position.set(-w / 2 + 0.44 + x, h / 2 - 0.44 + y, 0.29);
    });
    return { canvas, camera: [0, 0.3, 8.2], target: [0, 0, 0], polar: [0.38, 0.6], spin: 'sway' };
  }

  if (kind === 'tshirt') {
    // A T-shirt front in the chosen colour with the design printed on the chest.
    const fabric = matte('#f7f6f2', 0.95);
    fabric.side = THREE.DoubleSide;
    const shirt = new THREE.Shape();
    shirt.moveTo(-0.45, 2.1);
    shirt.quadraticCurveTo(0, 1.75, 0.45, 2.1);
    shirt.lineTo(1.25, 1.85);
    shirt.lineTo(2.05, 0.95);
    shirt.lineTo(1.55, 0.55);
    shirt.lineTo(1.25, 0.85);
    shirt.lineTo(1.25, -2.1);
    shirt.lineTo(-1.25, -2.1);
    shirt.lineTo(-1.25, 0.85);
    shirt.lineTo(-1.55, 0.55);
    shirt.lineTo(-2.05, 0.95);
    shirt.lineTo(-1.25, 1.85);
    shirt.closePath();
    mesh(new THREE.ShapeGeometry(shirt, 16), fabric);
    const collar = mesh(new THREE.TorusGeometry(0.47, 0.05, 10, 48, Math.PI), fabric, 2.08);
    collar.rotation.z = Math.PI;
    collar.scale.y = 0.62;
    printed.roughness = 0.9;
    printed.transparent = true;
    const print = mesh(new THREE.PlaneGeometry(1.5, 1.725), printed, 0.55);
    print.position.z = 0.01;
    return { canvas, camera: [0, 0.2, 10.2], target: [0, 0.1, 0], polar: [0.38, 0.58], spin: 'sway', blank: fabric };
  }

  // Apron: a bib apron shape cut from the print, with neck strap and waist ties.
  printed.roughness = 0.9;
  printed.side = THREE.DoubleSide;
  const shape = new THREE.Shape();
  shape.moveTo(-0.75, 2.2);
  shape.lineTo(0.75, 2.2);
  shape.lineTo(0.78, 1.55);
  shape.quadraticCurveTo(0.9, 0.75, 1.35, 0.55);
  shape.lineTo(1.4, -2.0);
  shape.quadraticCurveTo(1.4, -2.2, 1.2, -2.2);
  shape.lineTo(-1.2, -2.2);
  shape.quadraticCurveTo(-1.4, -2.2, -1.4, -2.0);
  shape.lineTo(-1.35, 0.55);
  shape.quadraticCurveTo(-0.9, 0.75, -0.78, 1.55);
  shape.closePath();
  const geometry = new THREE.ShapeGeometry(shape, 24);
  // Map the print across the apron's outline (the shape spans x -1.4..1.4, y -2.2..2.2).
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < position.count; i += 1) uv.setXY(i, (position.getX(i) + 1.4) / 2.8, (position.getY(i) + 2.2) / 4.4);
  mesh(geometry, printed);
  const strap = matte('#e9e1cf', 0.9);
  const tube = (points: [number, number, number][]) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 40, 0.045, 10), strap);
  tube([[-0.68, 2.18, 0], [-0.6, 2.9, -0.15], [0, 3.25, -0.3], [0.6, 2.9, -0.15], [0.68, 2.18, 0]]);
  tube([[-1.36, 0.5, 0], [-1.75, 0.45, -0.1], [-1.95, 0.1, -0.05], [-1.85, -0.5, 0.05]]);
  tube([[1.36, 0.5, 0], [1.75, 0.45, -0.1], [1.95, 0.1, -0.05], [1.85, -0.5, 0.05]]);
  return { canvas, camera: [0, 0.4, 10.5], target: [0, 0.4, 0], polar: [0.38, 0.58], spin: 'sway' };
}

function addLights(scene: THREE.Scene) {
  scene.add(new THREE.HemisphereLight('#fffaf0', '#b9b2a2', 1.6));
  const key = new THREE.DirectionalLight('#ffffff', 2.2);
  key.position.set(3, 4, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#ffe8d0', 0.9);
  rim.position.set(-4, 2, -3);
  scene.add(rim);
}

// A still picture of the model, the same as the 3D preview's opening view, for shop cards.
// Made on the dev server by `saveProductStills` below; the files live in public/shop/.
export async function renderStill(kind: PreviewKind, spec: DesignSpec, width: number, height: number): Promise<string> {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  addLights(scene);
  const printed = new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.05 });
  const group = new THREE.Group();
  const built = buildModel(kind, group, printed, (geometry) => geometry);
  const texture = new THREE.CanvasTexture(built.canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  printed.map = texture;
  scene.add(group);
  // Patterns and stickers can load a moment later: draw, wait, draw again.
  const draw = () => {
    renderDesign(built.canvas, spec);
    const ctx = built.canvas.getContext('2d');
    if (built.overlay && ctx) built.overlay(ctx, built.canvas.width, built.canvas.height);
    texture.needsUpdate = true;
  };
  draw();
  await new Promise((resolve) => setTimeout(resolve, 400));
  draw();
  if (built.spin === 'orbit') group.rotation.y = -0.35; // a little round, as when it starts turning
  const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 60);
  // Pulled back a little from the 3D view's camera so the whole product fits the wider card.
  const [cx, cy, cz] = built.camera;
  const [tx, ty, tz] = built.target;
  camera.position.set(tx + (cx - tx) * 1.15, ty + (cy - ty) * 1.15, tz + (cz - tz) * 1.15);
  camera.lookAt(tx, ty + 0.15, tz);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/webp', 0.86);
  renderer.dispose();
  return url;
}

// Run in the browser console on the dev server (npm run dev) after changing a model:
//   (await import('/src/DesignViewer.tsx')).saveProductStills()
// It saves public/shop/<product>.webp for every product with a 3D preview, or only the
// products named, for example saveProductStills(['mug']).
export async function saveProductStills(only?: string[]) {
  const { products } = await import('../content/shop-catalog');
  const { defaultSpec } = await import('./studio/designSpec');
  const saved: string[] = [];
  for (const product of products) {
    const kind = product.details?.preview;
    if (!kind || (only && !only.includes(product.id))) continue;
    const image = await renderStill(kind, defaultSpec(), 1120, 1000);
    const response = await fetch('/__dev/product-still', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: product.id, image }) });
    saved.push(`${product.id}: ${response.ok ? 'saved' : `failed (${response.status})`}`);
  }
  return saved;
}

// A 3D product you can turn by dragging. The chosen design is drawn onto a canvas shaped like
// the print area and applied to the model. Loaded only on product pages that use it, so it
// doesn't slow down the rest of SJT.
export default function DesignViewer({ kind, spec, description, blankColour, onUnavailable }: Props) {
  const blankRef = useRef<THREE.MeshStandardMaterial | undefined>(undefined);
  const mountRef = useRef<HTMLDivElement>(null);
  const printRef = useRef<{ canvas: HTMLCanvasElement; texture: THREE.CanvasTexture; overlay?: Built['overlay'] } | null>(null);
  const latest = useRef(spec);
  latest.current = spec;
  const [hint, setHint] = useState(true);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      onUnavailable();
      return;
    }
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    addLights(scene);

    const geometries: THREE.BufferGeometry[] = [];
    const printed = new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.05 });
    const group = new THREE.Group();
    const built = buildModel(kind, group, printed, (geometry) => { geometries.push(geometry); return geometry; });
    const texture = new THREE.CanvasTexture(built.canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    printed.map = texture;
    scene.add(group);
    printRef.current = { canvas: built.canvas, texture, overlay: built.overlay };
    blankRef.current = built.blank;
    if (built.blank && blankColour) built.blank.color.set(BLANK_COLOURS[blankColour] || '#f7f6f2');
    const redraw = () => {
      renderDesign(built.canvas, latest.current, redraw);
      const ctx = built.canvas.getContext('2d');
      if (built.overlay && ctx) built.overlay(ctx, built.canvas.width, built.canvas.height);
      texture.needsUpdate = true;
    };
    redraw();

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
    camera.position.set(...built.camera);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...built.target);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.minPolarAngle = Math.PI * built.polar[0];
    controls.maxPolarAngle = Math.PI * built.polar[1];
    if (built.spin === 'sway') {
      controls.minAzimuthAngle = -0.9;
      controls.maxAzimuthAngle = 0.9;
    }
    controls.autoRotate = built.spin === 'orbit' && !reducedMotion;
    controls.autoRotateSpeed = 1.4;
    let interacted = reducedMotion;
    controls.addEventListener('start', () => { controls.autoRotate = false; interacted = true; setHint(false); });

    const resize = () => {
      const { clientWidth: width, clientHeight: height } = mount;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(mount);
    resize();

    // Only animate while the viewer is on screen.
    let visible = true;
    const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    visibility.observe(mount);
    const clock = new THREE.Clock();
    renderer.setAnimationLoop(() => {
      if (!visible) return;
      if (built.spin === 'sway' && !interacted) group.rotation.y = Math.sin(clock.getElapsedTime() * 0.6) * 0.35;
      controls.update();
      renderer.render(scene, camera);
    });

    return () => {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      visibility.disconnect();
      controls.dispose();
      geometries.forEach((geometry) => geometry.dispose());
      group.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        (Array.isArray(object.material) ? object.material : [object.material]).forEach((material: THREE.Material & { map?: THREE.Texture | null }) => { material.map?.dispose(); material.dispose(); });
      });
      renderer.dispose();
      renderer.domElement.remove();
      printRef.current = null;
      blankRef.current = undefined;
    };
    // blankColour is applied by its own effect below; leaving it out avoids rebuilding the scene.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, onUnavailable]);

  useEffect(() => {
    if (blankRef.current && blankColour) blankRef.current.color.set(BLANK_COLOURS[blankColour] || '#f7f6f2');
  }, [blankColour]);

  // Redraw the print when the design changes, at most once per frame.
  useEffect(() => {
    let frame = 0;
    const redraw = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const print = printRef.current;
        if (!print) return;
        renderDesign(print.canvas, spec, redraw);
        const ctx = print.canvas.getContext('2d');
        if (print.overlay && ctx) print.overlay(ctx, print.canvas.width, print.canvas.height);
        print.texture.needsUpdate = true;
      });
    };
    redraw();
    return () => cancelAnimationFrame(frame);
  }, [spec]);

  return <div className="design-viewer" ref={mountRef} role="img" aria-label={`3D preview of the ${LABELS[kind]}${blankColour ? ` in ${blankColour.toLowerCase()}` : ''}: ${description}. Drag to turn it.`}>
    {hint && <span className="design-viewer-hint" aria-hidden="true">Drag to turn ⟲</span>}
  </div>;
}
