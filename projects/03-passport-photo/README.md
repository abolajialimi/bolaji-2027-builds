# 03 · AI Passport Photo

**Target:** Q2 · **Platforms:** Website and companion app

The local-first web MVP is runnable from the repository root with `npm run dev:passport`. It currently uses deterministic image-dimension and crop-shape checks; no AI model or photo upload service is connected.

## Purpose

Help users prepare a properly framed photo and export a digital image or print sheet for a selected identity-document requirement. Future AI-assisted checks may guide framing and image quality, but the tool must not generate or alter a person's identity features.

## MVP

- Upload or capture an image, then crop and position it with a clear preview.
- Select a supported country/document preset and show its source and last-checked date.
- Export a digital image and a print-ready layout.
- Explain image quality issues the tool can detect and let the user review all results.
- Choose common trim sizes (2 × 2 in, 35 × 45 mm, 50 × 70 mm) or enter a custom size in millimeters.
- Lay out multiple copies on A4 or US Letter paper with cut marks, then download the single photo PNG or print sheet JPG, export PDF, or print directly.
- Offer a separate document-scanner flow to capture or add multiple page images, reorder/remove pages, and export one A4 PDF.
- Allow optional grayscale PDF output while preserving original images.

## Acceptance Checks

- Users can adjust the crop before export and see the actual output dimensions.
- The selected physical size maps to a 300-DPI image and the sheet preview shows the requested copies that fit.
- Print output includes cut marks and instructs the user to print at actual size for physical dimensions.
- Photo processing only crops/resizes the user-supplied image; it does not generate or alter facial features.
- Supported presets are traceable to official requirement sources.
- The app does not claim guaranteed acceptance; automated checks are guidance only.
- Images are not uploaded or retained longer than the feature requires; disclose any processing path.
- Scanned pages remain in the browser, page order is reflected in the PDF, and portrait/landscape page orientation is preserved.

## Open Questions

- Which issuing authorities and document types are in the first supported set?
- Can all processing happen on-device, or is server-side image processing required?
- What official passport photo presets and print sizes should be prioritized?
- Should scanner export add image-only PDF options or additional formats such as JPEG bundles?