# AI Passport Photo · Delivery Plan

**Target:** Q2 · **Release:** Website and companion app

## Outcome

Help users prepare an authentic photo for a supported identity-document requirement, with clear framing guidance and reliable export. AI is an assistant for quality checks, not a way to create or alter identity.

## Product Boundaries

- Start from a photo captured or supplied by the user.
- AI or image analysis may flag framing, face position, lighting, blur, or background issues and explain how the user can retake or adjust the photo.
- Do not generate a face, change facial features, change apparent age or identity, or make edits intended to misrepresent the subject.
- Preserve the original image and require user review of every crop and export.
- Support only requirements that can be traced to a current official source; show the source and last-checked date.
- Do not promise acceptance. Automated checks are guidance and the issuing authority makes the decision.

## Phases

### 1. Validate requirements and audience

- Select a small initial set of countries and document types based on official requirements and user demand.
- Record required dimensions, background, composition, and source URLs for each preset.
- Decide whether image processing can remain on-device and document any third-party processing.

**Exit check:** each proposed preset has a verified source, a review date, and an owner for updates.

### 2. Build authentic photo preparation

- Implement capture/upload, crop and position controls, background preview, and output sizing.
- Support configurable physical photo dimensions and generate a multi-copy A4/US Letter print sheet with cut marks and PNG/JPG/PDF/print output.
- Show a before/after comparison and let the user reset to the original.
- Add print-sheet layout and digital export for the supported requirements.
- Add a separate document-scanner mode for camera capture or multi-image upload, page ordering, removal, grayscale, and multi-page PDF export.

**Exit check:** a user can control and inspect the photo crop, produce correctly sized print output at 300 DPI, and assemble ordered document pages into a correctly oriented PDF.

### 3. Add AI-assisted quality guidance

- Begin with deterministic checks where they are sufficient; add AI only for a measurable quality gap.
- Return actionable suggestions such as “move farther from the background” rather than silently editing the image.
- Show uncertainty and allow users to ignore or retry suggestions.
- Do not retain images for model training; establish deletion and vendor data handling before any server processing.

**Exit check:** checks improve task completion in testing without causing misleading confidence or unauthorized edits.

### 4. Verify and release

- Test lighting, skin tones, hairstyles, glasses, head coverings, and device camera differences without using protected-trait inference.
- Verify exports, metadata handling, deletion behavior, and the full privacy notice.
- Add a visible supported-requirements list and date last reviewed.

**Exit check:** acceptance checks in the project README pass and limitations are visible before export.

## Success Measures

- Successful photo export for supported presets.
- Fewer abandoned attempts after framing guidance is shown.
- Low rate of user corrections caused by incorrect automated flags.
- No unapproved image alteration or unexplained retention in the release workflow.

## Main Risks

- Official requirements change. Keep presets versioned, sourced, and easy to disable when stale.
- AI may overstate compliance or behave unevenly across image conditions. Use calibrated language, user review, and representative testing.
- Identity photos are sensitive. Minimize processing and retention; explain clearly when an image leaves the device.

## Decisions to Resolve

- First supported issuing authorities and document types.
- On-device versus server-side processing.
- Whether AI is necessary for v1 or whether guided deterministic checks are enough.
- Export formats, print sizes, and target platforms.