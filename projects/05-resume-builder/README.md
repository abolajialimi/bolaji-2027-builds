# 05 · Resume Builder

**Target:** Q4 · **Platforms:** Website and companion app

The web MVP is runnable from the repository root with `npm run dev:resume`.

## Purpose

Help people create a clear, editable resume and export it as a dependable document.

## MVP

- Guided entry for contact details, summary, work history, education, skills, and projects.
- Reorderable sections and a small set of readable templates.
- Live preview and PDF export with sensible page-break behavior.
- Save a draft locally; make account-based storage an explicit later decision.

## Acceptance Checks

- A user can create, edit, preview, and export a resume without an account.
- Exported text remains selectable and renders consistently on common page sizes.
- Templates have readable contrast, hierarchy, and accessible form labels.
- Users can clear their draft and understand where their data is stored.

## Open Questions

- Which paper sizes and languages are in the first release?
- Is a mobile app needed for full editing or primarily review and quick updates?
- Which export format beyond PDF is genuinely needed?