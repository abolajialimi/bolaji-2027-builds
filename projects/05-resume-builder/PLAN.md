# Resume Builder · Delivery Plan

**Target:** Q4 · **Release:** Website and companion app

## Outcome

Let a user create a polished, editable resume and export a readable PDF without requiring an account.

## Phases

### 1. Define the first audience and document model

- Choose an initial audience and language rather than trying to support every career format at once.
- Define structured sections for contact details, summary, experience, education, skills, and projects.
- Decide supported page sizes and what happens when content spans multiple pages.
- Use sample data to validate the model without collecting real personal information.

**Exit check:** a complete resume can be represented as structured data independent of a template.

### 2. Build the editing flow

- Create a guided form with save, edit, add, remove, and reorder actions.
- Provide clear validation without blocking users from expressing nonstandard career histories.
- Store drafts locally for v1 and add a clear erase/reset action.
- Make keyboard navigation, labels, and screen-reader status messages part of the workflow.

**Exit check:** users can complete and revisit a draft without an account or data loss during normal use.

### 3. Add preview and PDF export

- Implement a small set of readable templates with consistent typography and spacing.
- Keep preview content synchronized with form data.
- Generate selectable-text PDF output with robust page breaks and no clipped sections.
- Test common desktop and mobile print/export flows.

**Exit check:** generated PDFs match the preview, remain readable when printed, and preserve selectable text.

### 4. Release and refine

- Conduct usability tests with varied work histories, including gaps and career changes.
- Verify data clearing, responsive behavior, accessibility, and exported files.
- Add only the next template or format that user feedback supports.

**Exit check:** acceptance checks in the project README pass and users can export without unexpected layout changes.

## Success Measures

- Resume creation and PDF export completion rate.
- Number of export retries caused by layout or formatting problems.
- User-reported clarity of the editing flow and template readability.
- No requirement to submit personal data to create a usable first resume.

## Main Risks

- PDF rendering differs across browsers and devices. Test the exported artifact, not just the on-screen preview.
- Too many templates distract from export quality. Keep the initial set small.
- Resume data is sensitive. Use local-first storage in v1 and make any future cloud sync opt-in and explainable.

## Decisions to Resolve

- Initial audience, language, and page sizes.
- Web/mobile framework and PDF generation approach.
- Whether companion app editing is full-featured or focused on reviewing and quick updates.
- Whether DOCX export is essential for the first release or can follow PDF.