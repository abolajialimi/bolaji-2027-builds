# 01 · Calculator Suite

**Target:** Q1 · **Platforms:** Website and companion app

The web MVP is runnable from the repository root with `npm run dev:calculator`.

## Purpose

Build a dependable set of everyday calculators that gives the same answer and clear explanation on web and mobile.

## MVP

- Basic arithmetic with decimal input and recoverable error states.
- Percentage, discount, tax, tip, and bill-splitting tools.
- A small set of common unit conversions.
- Accessible keypad/keyboard controls and a short calculation history.
- Shared, independently tested calculation logic where the chosen stack allows it.

## Acceptance Checks

- Every calculation matches the vectors in [SPEC.md](SPEC.md).
- Invalid input never silently becomes a plausible-looking result.
- Results identify units and assumptions where relevant.
- Core workflows work on narrow screens and with keyboard navigation.

## Out of Scope for First Release

Scientific graphing, account sync, and financial advice. Any estimate must show its assumptions and is not an offer or guarantee.

## Open Questions

- Which framework will be used for the website and companion app?
- Should history remain only on-device in the first release?
- Which conversion categories are most useful to the intended audience?