# Calculator Suite · Delivery Plan

**Target:** Q1 · **Release:** Responsive website and companion app

## Outcome

Ship a small, dependable calculator collection whose web and mobile versions produce the same results. Correctness and clear errors matter more than the number of tools.

## Phases

### 1. Lock the first release

- Confirm the first calculator set: arithmetic, percentage, discount, tax, tip/split, and the conversion pairs in `SPEC.md`.
- Decide initial locale, decimal input behavior, currency display, and whether history is device-only.
- Keep scientific functions, accounts, and sync outside the first release.

**Exit check:** scope and input/output rules are agreed, including the money rounding policy.

### 2. Build and verify calculation logic

- Implement pure functions for each calculation, separate from display formatting.
- Use an explicit decimal approach for currency-sensitive values.
- Add unit tests for every vector and edge case in `SPEC.md`.
- Define stable error results for invalid input, divide-by-zero, and out-of-range values.

**Exit check:** all calculation tests pass and outputs are consistent across supported platforms.

### 3. Build the user workflows

- Add a basic calculator keypad and dedicated forms for percentage, split, and conversion tasks.
- Provide editable inputs, units, assumptions, and a concise result explanation.
- Add optional on-device history with a clear clear-history action.
- Support keyboard input, accessible labels, and narrow-screen layouts.

**Exit check:** a new user can complete each supported calculation without needing instructions.

### 4. Release and learn

- Test on representative desktop and mobile screen sizes and real devices.
- Verify keyboard, screen reader, decimal separator, and error-state behavior.
- Publish a short feedback channel and fix correctness or usability issues before adding tools.

**Exit check:** release build passes acceptance checks in the project README and linked specification.

## Success Measures

- All specification vectors pass in automated tests.
- No known high-severity calculation defects at release.
- Track completion and validation-error rates without collecting entered values.
- Collect user feedback on the most-used calculators to guide the next iteration.

## Main Risks

- Floating-point rounding can make money totals appear inconsistent. Choose and test a decimal policy before building UI.
- Scope can balloon into a scientific calculator. Keep only the named MVP set until user feedback supports expansion.
- Different platform input controls can drift. Share calculation logic where practical and run the same vectors on both.

## Decisions to Resolve

- Web and mobile technology choices.
- Currency and locale support for v1.
- Whether calculation history is included at launch or deferred.