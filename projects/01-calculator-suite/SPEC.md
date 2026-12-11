# Calculator Suite · Functional Specification

This first specification defines deterministic calculation behavior. Implement calculations separately from UI formatting. Use a documented decimal strategy for money-related tools; do not rely on binary floating-point rounding as a currency policy.

## Shared Rules

- Reject missing, malformed, or non-finite numeric input with a visible validation error.
- Preserve full working precision internally and round only for display or an explicitly defined output rule.
- Use decimal half-up rounding to two decimal places for displayed currency in these examples.
- Do not treat blank input as zero unless the specific form explicitly says so.
- Display the selected currency and units; never imply that an estimate is guaranteed.

## Formulas

| Tool | Formula | Notes |
|---|---|---|
| Addition | `a + b` | Inputs may be signed decimals. |
| Subtraction | `a - b` | Inputs may be signed decimals. |
| Multiplication | `a * b` | Inputs may be signed decimals. |
| Division | `a / b` | Reject divisor `b = 0`. |
| Percentage of amount | `amount * rate / 100` | `rate` is expressed in percent units, e.g. `15` means 15%. |
| Discounted price | `price * (1 - rate / 100)` | Require `price >= 0` and `0 <= rate <= 100`. |
| Tax amount | `subtotal * rate / 100` | Require `subtotal >= 0` and `rate >= 0`; jurisdiction rules are out of scope. |
| Tip amount | `bill * rate / 100` | Require `bill >= 0` and `rate >= 0`. |
| Per-person split | `(bill + tip) / people` | Require `people` to be a positive whole number. |
| Celsius to Fahrenheit | `C * 9 / 5 + 32` | Temperature conversion. |
| Fahrenheit to Celsius | `(F - 32) * 5 / 9` | Temperature conversion. |
| Kilometers to miles | `km * 0.621371` | Display factor is an approximation. |
| Miles to kilometers | `mi / 0.621371` | Display factor is an approximation. |

## Test Vectors

Expected display values below use the shared currency rounding rule where applicable.

| Tool | Input | Expected |
|---|---|---|
| Addition | `12.5 + 7.25` | `19.75` |
| Subtraction | `12.5 - 20` | `-7.5` |
| Multiplication | `-3 * 2.5` | `-7.5` |
| Division | `7 / 2` | `3.5` |
| Division by zero | `7 / 0` | Validation error; no numeric result |
| Percentage | `15% of 80` | `12` |
| Discount | `$80 at 15% off` | `$68.00` |
| Tax | `$80 at 8.25%` | `$6.60` |
| Tip | `$48 at 20%` | `$9.60` |
| Split with tip | `$48 bill, 20% tip, 3 people` | `$19.20 per person` |
| Celsius to Fahrenheit | `0 C` | `32 F` |
| Fahrenheit to Celsius | `32 F` | `0 C` |
| Kilometers to miles | `10 km` | approximately `6.21371 mi` |
| Miles to kilometers | `1 mi` | approximately `1.60934 km` |

## Edge Cases to Test

- Empty input, whitespace-only input, malformed values, and excessively long input.
- Negative values where allowed and rejected values where constraints apply.
- Decimal boundary behavior, especially currency totals and per-person splits.
- Zero amount, zero percent, 100% discount, and invalid rates beyond allowed bounds.
- Rounding display must not alter stored input or subsequent calculation precision.
- Localized decimal separators and currency formatting must be explicit product decisions, not implicit parsing guesses.