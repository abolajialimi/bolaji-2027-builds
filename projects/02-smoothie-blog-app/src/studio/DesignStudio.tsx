import { useEffect, useRef, useState, type ChangeEvent, type PointerEvent as ReactPointerEvent } from 'react';
import type { PreviewKind } from '../../content/shop-catalog';
import { COLLECTIONS, PALETTES, PATTERNS, paintPattern, paletteByName, patternById, type Collection, type Palette } from './patterns';
import { STICKERS } from './stickers';
import { FONTS, PRINT_AREAS, defaultSpec, drawMotif, loadUserImage, newText, newUid, patternBackground, renderDesign, userImages, type Background, type DesignSpec, type Item, type ItemBox, type Motif, type UserImage } from './designSpec';

type Props = {
  kind: PreviewKind;
  spec: DesignSpec;
  onChange: (next: DesignSpec) => void;
  selected: string | null;
  onSelect: (uid: string | null) => void;
  images: UserImage[];
  onImagesChange: (next: UserImage[]) => void;
};

type Tab = 'ready' | 'build' | 'image';

function PatternThumb({ id, palette }: { id: string; palette: Palette }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (ctx) paintPattern(ctx, 120, 120, id, palette, patternById(id).fixed ? 1 : 2.4, 0);
  }, [id, palette]);
  return <canvas ref={ref} width={120} height={120} aria-hidden="true" />;
}

function MotifThumb({ motif }: { motif: Motif }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#fbf8f0';
    ctx.fillRect(0, 0, 72, 72);
    ctx.save();
    ctx.translate(36, 36);
    drawMotif(ctx, motif, 56);
    ctx.restore();
  }, [motif]);
  return <canvas ref={ref} width={72} height={72} aria-hidden="true" />;
}

// Rough print-quality check: an image used across the whole print area should have most of
// its pixels; smaller images may look soft when printed.
function lowResolution(image: UserImage, kind: PreviewKind, share = 1) {
  const area = PRINT_AREAS[kind];
  return image.width < area.w * 0.6 * share && image.height < area.h * 0.6 * share;
}

function Slider({ label, value, min, max, step, onChange, format }: { label: string; value: number; min: number; max: number; step: number; onChange: (value: number) => void; format?: (value: number) => string }) {
  return <label className="studio-slider"><span>{label}<small>{format ? format(value) : value}</small></span><input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} /></label>;
}

// The flat print area: everything placed can be dragged here; the 3D view follows.
export function FlatEditor({ kind, spec, onChange, selected, onSelect }: Pick<Props, 'kind' | 'spec' | 'onChange' | 'selected' | 'onSelect'>) {
  const area = PRINT_AREAS[kind];
  const width = 1000;
  const height = Math.round(width * area.h / area.w);
  const ref = useRef<HTMLCanvasElement>(null);
  const boxes = useRef<ItemBox[]>([]);
  const drag = useRef<{ uid: string; dx: number; dy: number } | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const frame = requestAnimationFrame(() => {
      boxes.current = renderDesign(canvas, spec, () => setTick((n) => n + 1));
      const box = boxes.current.find((item) => item.uid === selected);
      const ctx = canvas.getContext('2d');
      if (box && ctx) {
        ctx.save();
        ctx.setLineDash([12, 8]);
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#ffffff';
        ctx.strokeRect(box.x - 6, box.y - 6, box.w + 12, box.h + 12);
        ctx.strokeStyle = '#26332b';
        ctx.lineDashOffset = 10;
        ctx.strokeRect(box.x - 6, box.y - 6, box.w + 12, box.h + 12);
        ctx.restore();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [spec, selected, tick, width, height]);

  const point = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: (event.clientX - rect.left) / rect.width * width, y: (event.clientY - rect.top) / rect.height * height };
  };

  return <div className="flat-editor">
    <canvas ref={ref} width={width} height={height}
      onPointerDown={(event) => {
        const p = point(event);
        const hit = [...boxes.current].reverse().find((box) => p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h);
        onSelect(hit?.uid || null);
        if (!hit) return;
        const item = spec.items.find((entry) => entry.uid === hit.uid)!;
        drag.current = { uid: hit.uid, dx: p.x - item.x * width, dy: p.y - item.y * height };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (!drag.current) return;
        const p = point(event);
        const { uid, dx, dy } = drag.current;
        const x = Math.min(1, Math.max(0, (p.x - dx) / width));
        const y = Math.min(1, Math.max(0, (p.y - dy) / height));
        onChange({ ...spec, items: spec.items.map((item) => item.uid === uid ? { ...item, x, y } : item) });
      }}
      onPointerUp={() => { drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }}
      aria-label="Flat view of the print area. Tap an item to select it and drag to move it; the sliders in the studio move it too." />
    <p>{area.note} Tap an item to select it, then drag to move it.</p>
  </div>;
}

export function DesignStudio({ kind, spec, onChange, selected, onSelect, images, onImagesChange }: Props) {
  const bg = spec.background;
  const [tab, setTab] = useState<Tab>(bg.type === 'pattern' ? 'ready' : bg.type === 'build' ? 'build' : 'image');
  const [collection, setCollection] = useState<Collection>(bg.type === 'pattern' ? patternById(bg.id).collection : 'Ankara');
  const [rightsOk, setRightsOk] = useState(false);
  const [uploadMessage, setUploadMessage] = useState('');
  const selectedItem = spec.items.find((item) => item.uid === selected);

  const setBackground = (next: Background) => onChange({ ...spec, background: next });
  const updateBackground = (patch: Partial<Background>) => onChange({ ...spec, background: { ...bg, ...patch } as Background });
  const updateItem = (uid: string, patch: Partial<Item>) => onChange({ ...spec, items: spec.items.map((item) => item.uid === uid ? { ...item, ...patch } as Item : item) });
  const addItem = (item: Item) => { onChange({ ...spec, items: [...spec.items, item] }); onSelect(item.uid); };
  const removeItem = (uid: string) => { onChange({ ...spec, items: spec.items.filter((item) => item.uid !== uid) }); onSelect(null); };

  const buildBackground = (motif: Motif): Background => ({ type: 'build', motif, layout: 'offset', size: 1, spacing: 1.5, turn: 0, colour: '#f4e3c3' });

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files || [])];
    event.target.value = '';
    const added: UserImage[] = [];
    for (const file of files) {
      if (!file.type.startsWith('image/')) { setUploadMessage(`${file.name} isn’t an image.`); continue; }
      if (file.size > 25 * 1024 * 1024) { setUploadMessage(`${file.name} is over 25 MB. Try a smaller copy.`); continue; }
      try { added.push(await loadUserImage(file)); } catch (error) { setUploadMessage(error instanceof Error ? error.message : 'That image could not be opened.'); }
    }
    if (added.length) {
      onImagesChange([...images, ...added]);
      setUploadMessage(`${added.length === 1 ? 'Image' : `${added.length} images`} added. Use ${added.length === 1 ? 'it' : 'them'} as the background, repeat ${added.length === 1 ? 'it' : 'them'} into a pattern, or place ${added.length === 1 ? 'it' : 'them'} on the design.`);
    }
  }

  function removeImage(id: string) {
    const entry = userImages.get(id);
    if (entry) URL.revokeObjectURL(entry.src);
    userImages.delete(id);
    onImagesChange(images.filter((image) => image.id !== id));
    const usesImage = (b: Background) => (b.type === 'image' && b.imageId === id) || (b.type === 'build' && b.motif.kind === 'image' && b.motif.id === id);
    onChange({ background: usesImage(spec.background) ? patternBackground('ankara-diamond') : spec.background, items: spec.items.filter((item) => !(item.type === 'image' && item.imageId === id)) });
  }

  const motifs: Motif[] = [...STICKERS.map((sticker) => ({ kind: 'sticker' as const, id: sticker.id })), ...images.map((image) => ({ kind: 'image' as const, id: image.id }))];
  const motifName = (motif: Motif) => motif.kind === 'sticker' ? STICKERS.find((sticker) => sticker.id === motif.id)?.name || motif.id : images.find((image) => image.id === motif.id)?.name || 'Your image';
  const backgroundImage = bg.type === 'image' ? images.find((image) => image.id === bg.imageId) : undefined;

  return <div className="design-studio">
    <div className="studio-heading"><h2>Design it your way</h2><button type="button" className="studio-link" onClick={() => { onChange(defaultSpec()); onSelect(null); setTab('ready'); setCollection('Ankara'); }}>Start again</button></div>

    <section className="studio-section" aria-labelledby="studio-background">
      <h3 id="studio-background">1 · Background</h3>
      <div className="studio-tabs" role="tablist">
        {([['ready', 'Our patterns'], ['build', 'Build a pattern'], ['image', 'Your image']] as [Tab, string][]).map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label}</button>)}
      </div>

      {tab === 'ready' && <>
        <div className="studio-chips" role="group" aria-label="Pattern collections">
          {COLLECTIONS.filter((item) => item !== 'Your photo').map((item) => <button key={item} type="button" className={collection === item ? 'active' : ''} aria-pressed={collection === item} onClick={() => setCollection(item)}>{item}</button>)}
        </div>
        <div className="studio-swatches">
          {PATTERNS.filter((pattern) => pattern.collection === collection).map((pattern) => {
            const active = bg.type === 'pattern' && bg.id === pattern.id;
            return <button key={pattern.id} type="button" className={active ? 'active' : ''} aria-pressed={active} onClick={() => setBackground(patternBackground(pattern.id))}>
              <PatternThumb id={pattern.id} palette={active && bg.type === 'pattern' ? bg.palette : paletteByName(pattern.palette)} />
              <span>{pattern.name}</span>
            </button>;
          })}
        </div>
        {bg.type === 'pattern' && <>
          <p className="studio-label">Colours</p>
          <div className="studio-palettes" role="group" aria-label="Colour sets">
            {PALETTES.map((palette) => <button key={palette.name} type="button" title={palette.name} aria-label={palette.name} aria-pressed={palette.colours.join() === bg.palette.join()} className={palette.colours.join() === bg.palette.join() ? 'active' : ''} onClick={() => updateBackground({ palette: [...palette.colours] as Palette })}>
              {palette.colours.map((colour) => <i key={colour} style={{ background: colour }} />)}
              <span>{palette.name}</span>
            </button>)}
          </div>
          <div className="studio-colours" role="group" aria-label="Your own colours">
            {bg.palette.map((colour, index) => <label key={index}><input type="color" value={colour} onChange={(event) => { const next = [...bg.palette] as Palette; next[index] = event.target.value; updateBackground({ palette: next }); }} /><span>{index === 0 ? 'Back' : index}</span></label>)}
          </div>
          {!patternById(bg.id).fixed && <div className="studio-row">
            <Slider label="Pattern size" value={bg.scale} min={0.4} max={2.5} step={0.05} onChange={(scale) => updateBackground({ scale })} format={(v) => `${Math.round(v * 100)}%`} />
            <Slider label="Rotate" value={bg.rotation} min={0} max={180} step={1} onChange={(rotation) => updateBackground({ rotation })} format={(v) => `${v}°`} />
          </div>}
        </>}
      </>}

      {tab === 'build' && <>
        <p className="studio-hint">Pick something to repeat, then set the layout. Your own images can be repeated too: add them under “Your images”.</p>
        <div className="studio-motifs" role="group" aria-label="What to repeat">
          {motifs.map((motif) => {
            const active = bg.type === 'build' && bg.motif.kind === motif.kind && bg.motif.id === motif.id;
            return <button key={`${motif.kind}-${motif.id}`} type="button" title={motifName(motif)} aria-label={`Repeat ${motifName(motif)}`} aria-pressed={active} className={active ? 'active' : ''} onClick={() => setBackground(bg.type === 'build' ? { ...bg, motif } : buildBackground(motif))}><MotifThumb motif={motif} /></button>;
          })}
        </div>
        {bg.type === 'build' ? <>
          <div className="studio-chips" role="group" aria-label="Layout">
            {([['grid', 'Grid'], ['offset', 'Brick'], ['scatter', 'Scattered']] as const).map(([id, label]) => <button key={id} type="button" className={bg.layout === id ? 'active' : ''} aria-pressed={bg.layout === id} onClick={() => updateBackground({ layout: id })}>{label}</button>)}
          </div>
          <div className="studio-row">
            <Slider label="Size" value={bg.size} min={0.4} max={3} step={0.05} onChange={(size) => updateBackground({ size })} format={(v) => `${Math.round(v * 100)}%`} />
            <Slider label="Spacing" value={bg.spacing} min={0.8} max={3} step={0.05} onChange={(spacing) => updateBackground({ spacing })} format={(v) => `${Math.round(v * 100)}%`} />
            <Slider label="Turn" value={bg.turn} min={0} max={180} step={1} onChange={(turn) => updateBackground({ turn })} format={(v) => `${v}°`} />
          </div>
          <label className="studio-inline-colour"><input type="color" value={bg.colour} onChange={(event) => updateBackground({ colour: event.target.value })} />Background colour</label>
        </> : <p className="studio-hint">Choose something above to start your pattern.</p>}
      </>}

      {tab === 'image' && <>
        {images.length ? <div className="studio-motifs" role="group" aria-label="Use an image as the background">
          {images.map((image) => {
            const active = bg.type === 'image' && bg.imageId === image.id;
            return <button key={image.id} type="button" title={image.name} aria-label={`Use ${image.name} as the background`} aria-pressed={active} className={active ? 'active' : ''} onClick={() => setBackground({ type: 'image', imageId: image.id, zoom: 1 })}><img src={image.src} alt="" /></button>;
          })}
        </div> : <p className="studio-hint">Add a photo or artwork under “Your images” below, then choose it here to cover the whole design.</p>}
        {bg.type === 'image' && <>
          <Slider label="Zoom" value={bg.zoom} min={1} max={3} step={0.05} onChange={(zoom) => updateBackground({ zoom })} format={(v) => `${Math.round(v * 100)}%`} />
          {backgroundImage && lowResolution(backgroundImage, kind, bg.zoom) && <p className="studio-warning" role="status">This image is {backgroundImage.width} × {backgroundImage.height} pixels, which may look blurry printed this large. A bigger original will print sharper.</p>}
        </>}
      </>}
    </section>

    <section className="studio-section" aria-labelledby="studio-add">
      <h3 id="studio-add">2 · Add on top</h3>
      <button type="button" className="studio-add-text" onClick={() => addItem(newText(kind, 'Your text'))}>+ Add text</button>
      <div className="studio-motifs small" role="group" aria-label="Add a sticker">
        {STICKERS.map((sticker) => <button key={sticker.id} type="button" title={sticker.name} aria-label={`Add ${sticker.name}`} onClick={() => addItem({ uid: newUid(), type: 'sticker', id: sticker.id, x: 0.5, y: 0.5, size: 0.22, rotation: 0 })}><MotifThumb motif={{ kind: 'sticker', id: sticker.id }} /></button>)}
        {images.map((image) => <button key={image.id} type="button" title={image.name} aria-label={`Place ${image.name} on the design`} onClick={() => addItem({ uid: newUid(), type: 'image', imageId: image.id, x: 0.5, y: 0.5, size: 0.35, rotation: 0 })}><img src={image.src} alt="" /></button>)}
      </div>

      {selectedItem && <div className="studio-selected">
        <p className="studio-label">Selected: {selectedItem.type === 'text' ? 'text' : selectedItem.type === 'sticker' ? STICKERS.find((sticker) => sticker.id === selectedItem.id)?.name : 'your image'}</p>
        {selectedItem.type === 'text' && <>
          <input className="studio-text" type="text" maxLength={24} value={selectedItem.value} aria-label="Text" onChange={(event) => updateItem(selectedItem.uid, { value: event.target.value })} />
          <div className="studio-chips" role="group" aria-label="Font">
            {FONTS.map((font) => <button key={font.name} type="button" className={selectedItem.font === font.name ? 'active' : ''} aria-pressed={selectedItem.font === font.name} style={{ font: font.css.replace('{size}', '14') }} onClick={() => updateItem(selectedItem.uid, { font: font.name })}>{font.name}</button>)}
          </div>
          <div className="studio-row">
            <label className="studio-inline-colour"><input type="color" value={selectedItem.colour} onChange={(event) => updateItem(selectedItem.uid, { colour: event.target.value })} />Text colour</label>
            <label className="studio-inline-colour"><input type="checkbox" checked={selectedItem.pill} onChange={(event) => updateItem(selectedItem.uid, { pill: event.target.checked })} />Label behind</label>
            {selectedItem.pill && <label className="studio-inline-colour"><input type="color" value={selectedItem.pillColour} onChange={(event) => updateItem(selectedItem.uid, { pillColour: event.target.value })} />Label colour</label>}
          </div>
        </>}
        <div className="studio-row">
          <Slider label="Size" value={selectedItem.size} min={selectedItem.type === 'text' ? 0.02 : 0.05} max={selectedItem.type === 'text' ? 0.3 : 1} step={0.005} onChange={(size) => updateItem(selectedItem.uid, { size })} format={(v) => `${Math.round(v * 100)}`} />
          <Slider label="Rotate" value={selectedItem.rotation} min={-180} max={180} step={1} onChange={(rotation) => updateItem(selectedItem.uid, { rotation })} format={(v) => `${v}°`} />
          <Slider label="Left ↔ right" value={selectedItem.x} min={0} max={1} step={0.005} onChange={(x) => updateItem(selectedItem.uid, { x })} format={(v) => `${Math.round(v * 100)}%`} />
          <Slider label="Up ↕ down" value={selectedItem.y} min={0} max={1} step={0.005} onChange={(y) => updateItem(selectedItem.uid, { y })} format={(v) => `${Math.round(v * 100)}%`} />
        </div>
        <div className="studio-actions">
          <button type="button" onClick={() => addItem({ ...selectedItem, uid: newUid(), x: Math.min(1, selectedItem.x + 0.05), y: Math.min(1, selectedItem.y + 0.05) })}>Duplicate</button>
          <button type="button" onClick={() => onChange({ ...spec, items: [...spec.items.filter((item) => item.uid !== selectedItem.uid), selectedItem] })}>Bring to front</button>
          <button type="button" onClick={() => removeItem(selectedItem.uid)}>Remove</button>
          <button type="button" onClick={() => onSelect(null)}>Done</button>
        </div>
      </div>}
    </section>

    <section className="studio-section" aria-labelledby="studio-images">
      <h3 id="studio-images">3 · Your images</h3>
      <p className="studio-hint">Add your own photos or artwork. They stay on this device while you design and aren’t uploaded to SJT. Every personalised order is checked by hand before printing.</p>
      <label className="studio-check"><input type="checkbox" checked={rightsOk} onChange={(event) => setRightsOk(event.target.checked)} />I took these images or have permission to use them, and they don’t include anyone who hasn’t agreed.</label>
      <label className={`studio-upload ${rightsOk ? '' : 'disabled'}`}><input type="file" accept="image/png,image/jpeg,image/webp" multiple disabled={!rightsOk} onChange={upload} />+ Add images</label>
      {uploadMessage && <p className="studio-hint" role="status">{uploadMessage}</p>}
      {images.length > 0 && <ul className="studio-image-list">
        {images.map((image) => <li key={image.id}>
          <img src={image.src} alt="" />
          <span>{image.name}<small>{image.width} × {image.height}{lowResolution(image, kind) ? ' · may be blurry as a full background' : ''}</small></span>
          <button type="button" onClick={() => removeImage(image.id)} aria-label={`Remove ${image.name}`}>Remove</button>
        </li>)}
      </ul>}
    </section>
  </div>;
}
