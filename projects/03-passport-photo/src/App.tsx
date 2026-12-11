import { ChangeEvent, useEffect, useRef, useState } from 'react';

type PhotoPreset = 'square-2' | 'portrait-35-45' | 'portrait-50-70' | 'custom';
type Paper = 'a4' | 'letter';
type ScanPage = { id: string; name: string; url: string; width: number; height: number };

const photoPresets: Record<Exclude<PhotoPreset, 'custom'>, { label: string; widthMm: number; heightMm: number }> = {
  'square-2': { label: '2 × 2 in · 51 × 51 mm', widthMm: 50.8, heightMm: 50.8 },
  'portrait-35-45': { label: '35 × 45 mm', widthMm: 35, heightMm: 45 },
  'portrait-50-70': { label: '50 × 70 mm', widthMm: 50, heightMm: 70 },
};

const PRINT_DPI = 300;
const MM_PER_INCH = 25.4;

function App() {
  const [mode, setMode] = useState<'photo' | 'scanner'>('photo');
  const [imageUrl, setImageUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [preset, setPreset] = useState<PhotoPreset>('square-2');
  const [customWidth, setCustomWidth] = useState(35);
  const [customHeight, setCustomHeight] = useState(45);
  const [paper, setPaper] = useState<Paper>('a4');
  const [copies, setCopies] = useState(4);
  const [zoom, setZoom] = useState(1);
  const [horizontal, setHorizontal] = useState(0);
  const [vertical, setVertical] = useState(0);
  const [message, setMessage] = useState('');
  const [scanPages, setScanPages] = useState<ScanPage[]>([]);
  const [scanName, setScanName] = useState('scanned-document');
  const [grayscale, setGrayscale] = useState(false);
  const [scannerMessage, setScannerMessage] = useState('');
  const imageRef = useRef<HTMLImageElement>(null);
  const printCanvasRef = useRef<HTMLCanvasElement>(null);
  const scanUrls = useRef(new Set<string>());

  useEffect(() => () => { if (imageUrl) URL.revokeObjectURL(imageUrl); }, [imageUrl]);
  useEffect(() => () => scanUrls.current.forEach((url) => URL.revokeObjectURL(url)), []);

  const photoSize = preset === 'custom' ? { widthMm: customWidth, heightMm: customHeight } : photoPresets[preset];
  const output = { width: Math.round(photoSize.widthMm / MM_PER_INCH * PRINT_DPI), height: Math.round(photoSize.heightMm / MM_PER_INCH * PRINT_DPI) };
  const ratio = photoSize.widthMm / photoSize.heightMm;
  const paperSize = paper === 'a4' ? { widthMm: 210, heightMm: 297, label: 'A4' } : { widthMm: 215.9, heightMm: 279.4, label: 'US Letter' };
  const photoGapMm = 3;
  const paperMarginMm = 8;
  const columns = Math.max(0, Math.floor((paperSize.widthMm - paperMarginMm * 2 + photoGapMm) / (photoSize.widthMm + photoGapMm)));
  const rows = Math.max(0, Math.floor((paperSize.heightMm - paperMarginMm * 2 + photoGapMm) / (photoSize.heightMm + photoGapMm)));
  const maxCopies = columns * rows;
  const arrangedCopies = Math.min(copies, maxCopies);
  const sourceRatio = dimensions.width / (dimensions.height || 1);
  const resolutionGood = dimensions.width >= output.width && dimensions.height >= output.height;
  const ratioClose = Math.abs(sourceRatio - ratio) < 0.22;

  function loadPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setMessage('Choose an image file to continue.');
      return;
    }
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    setImageUrl(URL.createObjectURL(file));
    setFileName(file.name);
    setDimensions({ width: 0, height: 0 });
    setZoom(1);
    setHorizontal(0);
    setVertical(0);
    setMessage('');
  }

  function createPhotoCanvas() {
    const image = imageRef.current;
    if (!image || !image.naturalWidth) return null;
    const canvas = document.createElement('canvas');
    canvas.width = output.width;
    canvas.height = output.height;
    const context = canvas.getContext('2d');
    if (!context) return null;

    let cropWidth: number;
    let cropHeight: number;
    if (image.naturalWidth / image.naturalHeight > ratio) {
      cropHeight = image.naturalHeight / zoom;
      cropWidth = cropHeight * ratio;
    } else {
      cropWidth = image.naturalWidth / zoom;
      cropHeight = cropWidth / ratio;
    }
    const xRoom = Math.max(0, image.naturalWidth - cropWidth);
    const yRoom = Math.max(0, image.naturalHeight - cropHeight);
    const sourceX = (image.naturalWidth - cropWidth) / 2 + xRoom * horizontal / 200;
    const sourceY = (image.naturalHeight - cropHeight) / 2 + yRoom * vertical / 200;
    context.drawImage(image, sourceX, sourceY, cropWidth, cropHeight, 0, 0, output.width, output.height);
    return canvas;
  }

  function createPrintSheet() {
    const photo = createPhotoCanvas();
    if (!photo || !maxCopies) return null;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(paperSize.widthMm / MM_PER_INCH * PRINT_DPI);
    canvas.height = Math.round(paperSize.heightMm / MM_PER_INCH * PRINT_DPI);
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    const photoWidth = photoSize.widthMm / MM_PER_INCH * PRINT_DPI;
    const photoHeight = photoSize.heightMm / MM_PER_INCH * PRINT_DPI;
    const gap = photoGapMm / MM_PER_INCH * PRINT_DPI;
    const margin = paperMarginMm / MM_PER_INCH * PRINT_DPI;
    const gridWidth = columns * photoWidth + Math.max(0, columns - 1) * gap;
    const gridHeight = rows * photoHeight + Math.max(0, rows - 1) * gap;
    const startX = Math.max(margin, (canvas.width - gridWidth) / 2);
    const startY = Math.max(margin, (canvas.height - gridHeight) / 2);
    const mark = Math.round(1.2 / MM_PER_INCH * PRINT_DPI);
    const markGap = Math.round(0.7 / MM_PER_INCH * PRINT_DPI);
    context.strokeStyle = '#79837d';
    context.lineWidth = Math.max(1, PRINT_DPI / 300);
    for (let index = 0; index < arrangedCopies; index += 1) {
      const x = startX + (index % columns) * (photoWidth + gap);
      const y = startY + Math.floor(index / columns) * (photoHeight + gap);
      context.drawImage(photo, x, y, photoWidth, photoHeight);
      context.beginPath();
      context.moveTo(x, y - markGap); context.lineTo(x, y - markGap - mark);
      context.moveTo(x + photoWidth, y - markGap); context.lineTo(x + photoWidth, y - markGap - mark);
      context.moveTo(x, y + photoHeight + markGap); context.lineTo(x, y + photoHeight + markGap + mark);
      context.moveTo(x + photoWidth, y + photoHeight + markGap); context.lineTo(x + photoWidth, y + photoHeight + markGap + mark);
      context.stroke();
    }
    return canvas;
  }

  useEffect(() => {
    const canvas = printCanvasRef.current;
    const sheet = createPrintSheet();
    if (!canvas || !sheet) return;
    canvas.width = sheet.width;
    canvas.height = sheet.height;
    const context = canvas.getContext('2d');
    context?.drawImage(sheet, 0, 0);
  }, [imageUrl, dimensions.width, dimensions.height, preset, customWidth, customHeight, paper, copies, zoom, horizontal, vertical]);

  function addScans(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []).filter((file) => file.type.startsWith('image/'));
    if (!files.length) {
      setScannerMessage('Choose one or more image files to scan.');
      return;
    }
    const pages = files.map((file) => {
      const url = URL.createObjectURL(file);
      scanUrls.current.add(url);
      return {
        id: `${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2)}`,
        name: file.name,
        url,
        width: 0,
        height: 0,
      };
    });
    setScanPages((current) => [...current, ...pages]);
    setScannerMessage('');
    event.target.value = '';
  }

  function removeScan(id: string) {
    setScanPages((current) => {
      const removed = current.find((page) => page.id === id);
      if (removed) {
        URL.revokeObjectURL(removed.url);
        scanUrls.current.delete(removed.url);
      }
      return current.filter((page) => page.id !== id);
    });
  }

  function moveScan(index: number, direction: -1 | 1) {
    setScanPages((current) => {
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= current.length) return current;
      const next = [...current];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return next;
    });
  }

  function recordScanDimensions(id: string, event: React.SyntheticEvent<HTMLImageElement>) {
    const { naturalWidth, naturalHeight } = event.currentTarget;
    setScanPages((current) => current.map((item) => item.id === id ? { ...item, width: naturalWidth, height: naturalHeight } : item));
  }

  async function exportScannedPdf() {
    if (!scanPages.length) return;
    setScannerMessage('Preparing your PDF…');
    try {
      const { jsPDF } = await import('jspdf');
      const pdf = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
      for (const [index, page] of scanPages.entries()) {
        const image = new Image();
        image.src = page.url;
        await new Promise<void>((resolve, reject) => {
          image.onload = () => resolve();
          image.onerror = () => reject(new Error(`Could not read ${page.name}`));
        });
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Your browser could not process a page.');
        if (grayscale) context.filter = 'grayscale(1)';
        context.drawImage(image, 0, 0);
        const data = canvas.toDataURL('image/jpeg', 0.88);
        const landscape = canvas.width > canvas.height;
        if (index === 0 && landscape) {
          pdf.deletePage(1);
          pdf.addPage('a4', 'landscape');
        } else if (index > 0) {
          pdf.addPage('a4', landscape ? 'landscape' : 'portrait');
        }
        const pageWidth = landscape ? 841.89 : 595.28;
        const pageHeight = landscape ? 595.28 : 841.89;
        const margin = 24;
        const scale = Math.min((pageWidth - margin * 2) / canvas.width, (pageHeight - margin * 2) / canvas.height);
        const drawWidth = canvas.width * scale;
        const drawHeight = canvas.height * scale;
        pdf.addImage(data, 'JPEG', (pageWidth - drawWidth) / 2, (pageHeight - drawHeight) / 2, drawWidth, drawHeight);
      }
      const safeName = scanName.trim().replace(/[^a-z0-9-_]+/gi, '-').replace(/^-+|-+$/g, '') || 'scanned-document';
      pdf.save(`${safeName}.pdf`);
      setScannerMessage(`PDF exported with ${scanPages.length} ${scanPages.length === 1 ? 'page' : 'pages'}.`);
    } catch (error) {
      setScannerMessage(error instanceof Error ? error.message : 'The PDF could not be created. Try again.');
    }
  }

  function exportPhoto() {
    const canvas = createPhotoCanvas();
    if (!canvas) {
      setMessage('Your browser could not prepare the image. Try another browser.');
      return;
    }
    canvas.toBlob((blob) => {
      if (!blob) {
        setMessage('The image could not be exported. Try again.');
        return;
      }
      const link = document.createElement('a');
      const downloadUrl = URL.createObjectURL(blob);
      link.href = downloadUrl;
      link.download = `${fileName.replace(/\.[^.]+$/, '') || 'photo'}-${photoSize.widthMm}x${photoSize.heightMm}mm.png`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      setMessage('Photo downloaded at the selected print dimensions. Verify your issuing authority’s photo rules.');
    }, 'image/png');
  }

  function downloadPrintSheet() {
    const canvas = createPrintSheet();
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) { setMessage('The print sheet could not be created. Try again.'); return; }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${fileName.replace(/\.[^.]+$/, '') || 'id-photo'}-${paper}.jpg`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage(`${arrangedCopies} ${arrangedCopies === 1 ? 'copy' : 'copies'} prepared on a ${paperSize.label} print sheet at 300 DPI.`);
    }, 'image/jpeg', 0.95);
  }

  async function exportPhotoPdf() {
    const canvas = createPrintSheet();
    if (!canvas) return;
    setMessage('Preparing print-ready PDF…');
    try {
      const { jsPDF } = await import('jspdf');
      const pdf = new jsPDF({ unit: 'mm', format: paper === 'a4' ? 'a4' : 'letter', orientation: 'portrait', compress: true });
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, paperSize.widthMm, paperSize.heightMm);
      pdf.save(`${fileName.replace(/\.[^.]+$/, '') || 'id-photo'}-${paper}.pdf`);
      setMessage(`Print-ready ${paperSize.label} PDF exported at ${PRINT_DPI} DPI.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The PDF could not be created. Try again.');
    }
  }

  function printPhotoSheet() {
    const canvas = createPrintSheet();
    if (!canvas) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      setMessage('Allow pop-ups to print, or download the PDF instead.');
      return;
    }
    const image = canvas.toDataURL('image/jpeg', 0.95);
    printWindow.document.write(`<!doctype html><html><head><title>ID photo print sheet</title><style>@page{size:${paper === 'a4' ? 'A4' : 'Letter'} portrait;margin:0}html,body{margin:0;width:${paperSize.widthMm}mm;height:${paperSize.heightMm}mm}img{width:${paperSize.widthMm}mm;height:${paperSize.heightMm}mm;display:block}</style></head><body><img src="${image}" onload="window.print()"></body></html>`);
    printWindow.document.close();
  }

  return <main className="frame-app">
    <header className="frame-header"><a className="frame-brand" href="#home"><span className="frame-mark">F</span><span>frame<span className="brand-period">.</span></span></a><span className="header-caption">PRIVATE PHOTO PREP</span><span className="header-step">A QUIETER KIND OF CHECK</span></header>
    <section className="frame-main" id="home">
      <div className="frame-intro"><p className="frame-kicker">A CAREFUL FIRST STEP</p><h1>{mode === 'photo' ? <>Photo day,<br /><em>made clearer.</em></> : <>Paperwork,<br /><em>made portable.</em></>}</h1><p>{mode === 'photo' ? 'Shape a photo for a document size, review it yourself, and export a clean crop.' : 'Capture or add pages, put them in order, and save everything as one tidy PDF.'} Your files stay on this device.</p><div className="privacy-note"><span className="privacy-icon">◉</span><span>LOCAL BY DESIGN<br /><b>No upload. No account.</b></span></div></div>

      <section className="editor" aria-label={mode === 'photo' ? 'Photo editor' : 'Document scanner'}>
        <div className="mode-tabs" role="tablist" aria-label="Choose a tool"><button role="tab" aria-selected={mode === 'photo'} className={mode === 'photo' ? 'active' : ''} onClick={() => setMode('photo')}>Photo prep</button><button role="tab" aria-selected={mode === 'scanner'} className={mode === 'scanner' ? 'active' : ''} onClick={() => setMode('scanner')}>Document scanner</button></div>
        {mode === 'photo' ? <>
        <div className="editor-head"><div><span className="frame-kicker">PHOTO PREP · 01</span><h2>Your ID photo canvas</h2></div><span className="local-chip"><i /> ON DEVICE</span></div>
        <div className="editor-body">
          <div className={`photo-stage ${imageUrl ? 'has-photo' : ''}`}>
            {imageUrl ? <><div className="crop-window custom-crop" style={{ aspectRatio: `${photoSize.widthMm}/${photoSize.heightMm}` }}><img ref={imageRef} src={imageUrl} alt="Your uploaded photo crop preview" onLoad={(event) => setDimensions({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })} style={{ objectPosition: `${50 + horizontal / 2}% ${50 + vertical / 2}%`, transform: `scale(${zoom})` }} /></div><div className="stage-label">PREVIEW · {photoSize.widthMm} × {photoSize.heightMm} mm</div></> : <label className="upload-zone"><input type="file" accept="image/*" onChange={loadPhoto} /><span className="upload-plus">+</span><strong>Choose a photo</strong><span>JPG, PNG or WebP · from this device</span><small>Use a clear, recent image with even light.</small></label>}
          </div>
          <div className="editor-controls">
            <label className="format-label">PHOTO SIZE<select value={preset} onChange={(event) => setPreset(event.target.value as PhotoPreset)}><option value="square-2">2 × 2 in · 51 × 51 mm</option><option value="portrait-35-45">35 × 45 mm</option><option value="portrait-50-70">50 × 70 mm</option><option value="custom">Custom size</option></select></label>
            {preset === 'custom' && <div className="custom-size-fields"><label>Width (mm)<input type="number" min="15" max="100" value={customWidth} onChange={(event) => setCustomWidth(Math.min(100, Math.max(15, Number(event.target.value) || 15)))} /></label><label>Height (mm)<input type="number" min="15" max="100" value={customHeight} onChange={(event) => setCustomHeight(Math.min(100, Math.max(15, Number(event.target.value) || 15)))} /></label></div>}
            {imageUrl ? <>
              <div className="control-row"><label htmlFor="zoom">Zoom</label><span>{zoom.toFixed(1)}×</span></div><input id="zoom" className="range-input" type="range" min="1" max="2.5" step="0.05" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} />
              <div className="control-row"><label htmlFor="horizontal">Horizontal position</label><span>{horizontal > 0 ? '+' : ''}{horizontal}</span></div><input id="horizontal" className="range-input" type="range" min="-100" max="100" value={horizontal} onChange={(event) => setHorizontal(Number(event.target.value))} />
              <div className="control-row"><label htmlFor="vertical">Vertical position</label><span>{vertical > 0 ? '+' : ''}{vertical}</span></div><input id="vertical" className="range-input" type="range" min="-100" max="100" value={vertical} onChange={(event) => setVertical(Number(event.target.value))} />
              <div className="photo-actions"><label className="replace-photo">Replace photo<input type="file" accept="image/*" onChange={loadPhoto} /></label><button className="export-button" onClick={exportPhoto}>Download photo <span>↗</span></button></div>
            </> : <div className="control-empty">Your crop controls will appear here after you choose an image.</div>}
            {message && <p className="frame-message" role="status">{message}</p>}
          </div>
        </div>
        <div className="editor-foot"><span>PHOTO OUTPUT</span><strong>{photoSize.widthMm} × {photoSize.heightMm} mm · {output.width} × {output.height} px</strong><span>300 DPI</span></div>
        {imageUrl && <section className="print-layout" aria-label="Print sheet layout"><div className="print-layout-head"><div><span className="frame-kicker">PRINT LAYOUT</span><h3>Make a sheet of copies.</h3></div><span className="local-chip"><i /> {arrangedCopies}{copies > maxCopies ? ` OF ${copies} REQUESTED` : ''} FIT</span></div><div className="print-layout-controls"><label>Paper<select value={paper} onChange={(event) => setPaper(event.target.value as Paper)}><option value="a4">A4 · 210 × 297 mm</option><option value="letter">US Letter · 8.5 × 11 in</option></select></label><label>Copies<input type="number" min="1" max={maxCopies} value={copies} onChange={(event) => setCopies(Math.min(maxCopies || 1, Math.max(1, Number(event.target.value) || 1)))} /></label></div><div className="print-canvas-wrap"><canvas ref={printCanvasRef} aria-label={`${arrangedCopies} copies on ${paperSize.label} paper`} /></div><div className="print-layout-foot"><span>{paperSize.label} · 300 DPI · CUT MARKS</span><span>{columns} across · {rows} rows · up to {maxCopies}</span></div><p className="photo-note">Generic trim sizes are not official approval presets. Verify current requirements with the issuing authority. For physical size accuracy, print at 100% / actual size and disable “fit to page”.</p><div className="print-actions"><button onClick={downloadPrintSheet}>Download sheet JPG</button><button onClick={exportPhotoPdf}>Download PDF</button><button onClick={printPhotoSheet}>Print sheet</button></div></section>}
        </> : <>
          <div className="editor-head"><div><span className="frame-kicker">DOCUMENT SCANNER · 02</span><h2>Pages, in order.</h2></div><span className="local-chip"><i /> ON DEVICE</span></div>
          <div className="scanner-content">
            <label className="scan-add"><input type="file" accept="image/*" capture="environment" multiple onChange={addScans} /><span className="scan-add-icon">＋</span><span><strong>Capture or add pages</strong><small>Use your camera or choose multiple images</small></span><b>ADD PAGES ↗</b></label>
            {scanPages.length ? <>
              <div className="scan-list-heading"><span>{scanPages.length} {scanPages.length === 1 ? 'PAGE' : 'PAGES'} · DRAG-FREE ORDER</span><span>PDF · A4</span></div>
              <ol className="scan-list">{scanPages.map((page, index) => <li key={page.id}>
                <span className="scan-page-number">{String(index + 1).padStart(2, '0')}</span>
                <img src={page.url} alt={`Document page ${index + 1}`} onLoad={(event) => recordScanDimensions(page.id, event)} />
                <span className="scan-page-info"><strong>Page {index + 1}</strong><small>{page.width && page.height ? `${page.width} × ${page.height} px` : page.name}</small></span>
                <span className="scan-page-actions"><button aria-label={`Move page ${index + 1} up`} disabled={index === 0} onClick={() => moveScan(index, -1)}>↑</button><button aria-label={`Move page ${index + 1} down`} disabled={index === scanPages.length - 1} onClick={() => moveScan(index, 1)}>↓</button><button aria-label={`Remove page ${index + 1}`} onClick={() => removeScan(page.id)}>×</button></span>
              </li>)}</ol>
              <div className="scanner-options"><label className="scan-name-label">PDF FILE NAME<input value={scanName} onChange={(event) => setScanName(event.target.value)} aria-label="PDF file name" /></label><label className="grayscale-toggle"><input type="checkbox" checked={grayscale} onChange={(event) => setGrayscale(event.target.checked)} /><span>Grayscale</span></label></div>
              <div className="scanner-actions"><p>Each image becomes one centered A4 page. Original images remain unchanged.</p><button className="export-button" onClick={exportScannedPdf}>Export {scanPages.length}-page PDF <span>↗</span></button></div>
            </> : <div className="scanner-empty"><span>01</span><p>Your pages will appear here. Add a scan or select images from your device.</p></div>}
            {scannerMessage && <p className="frame-message" role="status">{scannerMessage}</p>}
          </div>
          <div className="editor-foot"><span>SUPPORTED INPUT</span><strong>Camera · JPG · PNG · WebP</strong><span>PDF OUTPUT</span></div>
        </>}
      </section>
    </section>

    {mode === 'photo' && <section className="checks-section"><div className="checks-heading"><div><p className="frame-kicker">A MOMENT TO REVIEW</p><h2>Small checks, plainly stated.</h2></div><p>These are simple local checks, not an AI review or a decision by an issuing authority.</p></div><div className="checks-grid"><article className="check-item"><span className={imageUrl && resolutionGood ? 'check-mark good' : 'check-mark'}>{imageUrl && resolutionGood ? '✓' : '01'}</span><div><h3>Image detail</h3><p>{imageUrl ? `${dimensions.width} × ${dimensions.height} pixels${resolutionGood ? ' · enough for this export size' : ' · a higher-resolution source may look sharper'}` : 'Upload an image to check its pixel dimensions.'}</p></div></article><article className="check-item"><span className={imageUrl && ratioClose ? 'check-mark good' : 'check-mark'}>{imageUrl && ratioClose ? '✓' : '02'}</span><div><h3>Crop shape</h3><p>{imageUrl ? (ratioClose ? 'The source shape is close to this crop.' : 'The crop will trim some of the source image; adjust the preview.') : 'Choose a format, then review the crop before exporting.'}</p></div></article><article className="check-item"><span className="check-mark">03</span><div><h3>Your final review</h3><p>Check the background, expression, lighting, and the authority’s current rules yourself.</p></div></article></div></section>}
    <footer className="frame-footer"><span>FRAME · PHOTO PREPARATION</span><span>Original image features are never generated or changed.</span><span>2027</span></footer>
  </main>;
}

export default App;