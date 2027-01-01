# Specification: Full-Stack Calculator

This document was written before the implementation, and updated when a decision changed during development. It defines what is being built, the behaviour expected in edge cases, and the reasons behind the main decisions.

## 1. Goal

A calculator web application where a React frontend collects the input and a Go REST API performs every calculation. The priorities, in order, are correctness, clarity and maintainability. Extra features come last.

## 2. Scope

**In scope**

- Seven operations: addition, subtraction, multiplication, division, exponentiation, square root and percentage
- A keypad interface with left-to-right chaining
- Input validation in both layers
- Unit tests and a coverage report for both layers
- One Docker image that runs the whole application

**Out of scope**

- Operator precedence and parentheses. Chained operations run from left to right (see section 6)
- Memory keys and scientific functions beyond square root and power
- Calculation history, persistence, user accounts and authentication
- Arbitrary-precision arithmetic (see section 7)
- Cloud deployment

## 3. Operations

| Operation | `operation` value | Operands | Result |
|---|---|---|---|
| Addition | `add` | `a`, `b` | a + b |
| Subtraction | `subtract` | `a`, `b` | a - b |
| Multiplication | `multiply` | `a`, `b` | a × b |
| Division | `divide` | `a`, `b` | a ÷ b |
| Exponentiation | `power` | `a`, `b` | a raised to b |
| Square root | `sqrt` | `a` only | √a |
| Percentage | `percentage` | `a`, `b` | a% of b, that is a × b ÷ 100 |

"Percentage" is ambiguous in the assignment. Here it means "a% of b", so 15 and 200 give 30. The UI labels it "% of" to make this explicit.

## 4. API contract

### `GET /health`
Returns `200 OK` with `{ "status": "ok" }`.

### `POST /api/v1/calculate`

Request:

```json
{ "operation": "divide", "a": 10, "b": 4 }
```

Response, `200 OK`:

```json
{ "result": 2.5 }
```

Error response, for every error in the table below:

```json
{ "error": { "code": "DIVISION_BY_ZERO", "message": "Cannot divide by zero." } }
```

| Status | Code | When |
|---|---|---|
| 400 | `INVALID_REQUEST` | Malformed JSON, wrong types, unknown fields, a number too large for a float64, or a body larger than 4 KB |
| 400 | `UNKNOWN_OPERATION` | `operation` is missing or not in section 3 |
| 400 | `MISSING_OPERAND` | A required operand is absent or `null` |
| 400 | `UNEXPECTED_OPERAND` | `b` is sent with `sqrt` |
| 422 | `DIVISION_BY_ZERO` | Division with `b` = 0 |
| 422 | `NEGATIVE_SQUARE_ROOT` | Square root of a negative number |
| 422 | `UNDEFINED_RESULT` | A power with no real result |
| 422 | `RESULT_OUT_OF_RANGE` | The result is too large for a float64 |
| 500 | `INTERNAL_ERROR` | Unexpected failure. Details are logged, never returned |

`400` means the request itself is wrong. `422` means the request is well formed but the calculation is not possible.

The server limits how long it waits to read a request, to write a response and on an idle connection, so a slow or broken client cannot hold connections open.

## 5. Edge cases

Each row must have at least one backend test.

| Input | Expected |
|---|---|
| `divide` 5, 0 | `DIVISION_BY_ZERO` |
| `divide` 0, 5 | 0 |
| `multiply` 0, -5 | 0, never `-0` |
| `sqrt` 0 | 0 |
| `sqrt` -4 | `NEGATIVE_SQUARE_ROOT` |
| `power` 0, 0 | 1 (the convention used by Go and JavaScript) |
| `power` 2, -1 | 0.5 |
| `power` 0, -1 | `UNDEFINED_RESULT` (it is a division by zero) |
| `power` -8, 0.5 | `UNDEFINED_RESULT` (not a real number) |
| `power` 10, 400 | `RESULT_OUT_OF_RANGE` |
| `percentage` 15, 200 | 30 |
| `{"operation":"add","a":0,"b":5}` | 5. A zero operand is not a missing operand |
| `{"operation":"add","a":5}` | `MISSING_OPERAND` |
| `{"operation":"add","a":"5","b":1}` | `INVALID_REQUEST` |
| `{"operation":"add","a":1e999,"b":1}` | `INVALID_REQUEST` |

Go's JSON encoder cannot represent `NaN` or infinity, so the calculator must check every result before it reaches the HTTP layer.

## 6. Frontend behaviour

A keypad calculator with a display. The display has two lines: the pending operation, such as `5 ×`, and the current number. A negative first operand is shown in parentheses on the upper line only, such as `(-5) ×`.

**Keys:** digits, decimal point, `±`, `+`, `−`, `×`, `÷`, `xʸ`, `√`, `% of`, `=`, backspace and `C`.

### Chaining

Operations run immediately, from left to right, without precedence. This is how basic desk calculators work.

- Pressing an operator while a complete operation is pending sends that operation to the API. Its result becomes the first operand of the next one.
- The upper line shows the intermediate result (`5 ×`), so the user can see that 2 + 3 was already calculated.
- Each API call contains exactly one operation. The backend knows nothing about chaining.
- The next operation uses the unrounded result, not the rounded number on the display.

### Key rules

- The initial `0` is a real operand, so `× 5 =` gives 0. At the start and after `C`, every operator and `√` are enabled. `−` is the exception: there it is the sign of a new number (see "Negative numbers"). Deleting the last digit of a number goes back to this `0`, unless an operation is pending.
- Pressing a second operator straight after the first replaces it. `−` is the exception (see "Negative numbers").
- `√` applies at once to the number on the display, and leaves any pending operation waiting. It is disabled when there is no number on the display.
- `% of` is an operator like the others: `15`, `% of`, `200`, `=`.
- `±` changes the sign of the number or result on the display. This is input editing, not a calculation. When the display shows exactly 0, or a number is expected, it starts a negative entry instead.
- Backspace undoes the last thing typed, and results cannot be edited. It deletes the last character of an entry. When an operator is pending and no second number has been entered, it removes the operator, and the first operand returns to the display:
  - If it was typed, it returns exactly as it was typed and can still be edited. This includes the initial `0`, so the calculator returns to its initial state.
  - If it was a result, including an intermediate result or the result of `√`, it returns as a result with its unrounded value.
- This is how `×` can be changed to `−`, which would otherwise be a sign.
- `=` is disabled until both operands are present. Pressing it again after a result does nothing.
- After a result, a digit starts a new number and an operator continues from the result.
- An entry has at most 15 digits and one decimal point. A second point is ignored.
- All keys are disabled while a request is in progress, so requests cannot overlap.
- `C` clears everything.

### Negative numbers

If the user has entered a number or has a result, `−` subtracts. If a number is expected, `−` is its sign.

- When no operation is pending and the display shows a `0` that is not a result, `−` starts a negative entry. This is the case at the start and after `C`.
- After any other number, or after a result (including 0), `−` is subtraction. With a pending operation, it also subtracts after a typed `0`.
- Straight after any operator, including `+` and `−`, `−` starts a negative second operand and the display shows the sign.
- After a calculation error, `−` starts a new negative entry. The other operators stay disabled.
- `±` can also be pressed before the number: when the display shows exactly 0, after an operator and after a calculation error, it starts a negative entry.

While the entry is only the sign, it is not a number yet:

- `=` and `√` are disabled, and no request is sent.
- A digit or the decimal point continues the entry.
- Backspace or `±` removes the sign. The display goes back to 0, or to waiting for a number if an operation is pending. In that case, the next backspace removes the operator.
- Pressing `−` again does nothing.
- If an operation is pending, any other operator replaces it and discards the sign.

### Required key sequences

Each row must have a frontend test.

| Keys | Expected |
|---|---|
| `2 + 3 × 4 =` | 20, not 14 |
| `5 + × 3 =` | 15 |
| `9 + 1 6 √ =` | 13 |
| `1 5 % of 2 0 0 =` | 30 |
| `5 ± × 2 =` | -10 |
| `2 + 3 = × 4 =` | 20 |
| `2 + 3 = 7` | A new entry, 7 |
| `2 + 3 = =` | 5 |
| `1 . 5 . 2` | 1.52 |
| `1 ÷ 3 × 3 =` | 1, because the unrounded result is used |
| `8 ÷ 0 =`, then `5` | The error message, then a new entry, 5 |
| `− 5 + 8 =` | 3, with a single request: `add` with `a` = -5 and `b` = 8 |
| `× 5 =` | 0 |
| `5 × − 3 =` | -15 |
| `5 × 3 ± =` | -15 |
| `5 − − 3 =` | 8, sending `subtract` with `b` = -3 |
| `5 + − 3 =` | 2 |
| `2 + 3 = − 1 =` | 4 |
| `5 × − + 3 =` | 8 |
| `− 9 √` | The `NEGATIVE_SQUARE_ROOT` message |
| `0 − 5` | A new entry, -5 |
| `5 × 0 − 3 =` | -3, not -15 |
| `5 − 5 = − 3 =` | -3 |
| `5 × − =` | `=` is disabled and no request is sent |
| `8 ÷ 0 =`, then `− 5` | A new entry, -5 |
| `± 5 × 2 =` | -10 |
| `5 × ± 3 =` | -15 |
| `± ± 5` | 5 |
| `5 × ± ± 3 =` | 15 |
| `8 ÷ 0 =`, then `± 5` | A new entry, -5 |
| `5 × ⌫ − 3 =` | 2 |
| `5 + 3 ⌫ ⌫` | 5, with nothing pending |
| `5 × − ⌫ ⌫ − 3 =` | 2 |
| `9 × ⌫ ⌫` | 0 |
| `1 2 + ⌫ ⌫` | 1 |
| `5 + ⌫ 7` | 57 |
| `1 . 5 0 × ⌫` | 1.50 |
| `2 + 3 × ⌫` | 5, and backspace is then disabled |
| `× ⌫ − 5` | The entry -5, with no request |
| `2 + 3 × ⌫ × 4 =` | 20 |
| `1 ÷ 3 × ⌫ × 3 =` | 1, because the returned number is not rounded |
| `− 5 ×` | The upper line shows `(-5) ×` |

### Errors

- Calculation errors from the API (any `4xx`) are shown using their `message`. The user continues with `C` or by typing a new number, which can start with `−` or `±`.
- A calculation error discards everything, including an operation that was waiting. For example, when `√` fails in `9 + 4 ± √`, the `9 +` is discarded too.
- If the server cannot be reached, a general message is shown and the operation is kept, so the same key can be pressed again.
- Any `5xx` or unreadable response counts as "the server cannot be reached". The calculation itself may be valid, so it is worth retrying.
- A request that gets no answer within 10 seconds also counts as "the server cannot be reached". Without this limit, a request that never finishes would leave every key disabled, including `C`.

### Validation

The keypad prevents invalid input instead of reporting it afterwards: it cannot produce letters, two decimal points or an incomplete operation. The backend validates everything again, because it cannot trust its clients. Mathematical rules such as division by zero live only in the backend.

### Display, keyboard and accessibility

- Results are displayed with up to 15 significant digits.
- The physical keyboard works: digits, `+ - * / ^`, Enter or `=` for `=`, Escape for `C`, and Backspace. Both `.` and `,` enter a decimal point. Each key follows the same rules as its keypad button, so `-` is also the sign when a number is expected.
- Holding a key repeats it only for digits and Backspace. Otherwise, holding `-` after a number would subtract and then start a negative number.
- Known limitation: on some keyboard layouts, such as Spanish, the browser may not report `^` as a normal key. Use the `xʸ` button instead.
- Enter always means `=`, even when a button has focus or the key is held. Space activates the focused button.
- The layout works from 320 px wide. Every key has an accessible name, and results (including the intermediate ones of a chain) and errors are announced to screen readers. Typed digits are not.

### Visual design

- English UI, single light theme, centered card layout with a soft shadow on a warm beige page.
- 4-column button grid with a classic calculator layout (`C`, backspace and secondary actions at the top; primary operators in the right column).
- The colours are CSS custom properties, defined in one place in `index.css`:

| Element | Background | Text | Hover background |
|---|---|---|---|
| Page | `#E3DED3` | `#2B2024` | |
| Card | `#F5EDE4` | | |
| Display | `#FBF9F5` | `#2B2024`; upper line `#6B5D62`; errors `#B00020` | |
| Digits and `.` | `#FFFFFF` | `#2B2024` | `#F8F2EB` |
| `C` and backspace | `#EBD3D8` | `#2B2024` | `#E1C3CA` |
| `√`, `xʸ`, `% of`, `±` | `#F2A9BC` | `#2B2024` | `#EC94AB` |
| `÷`, `×`, `−`, `+` | `#D81B5B` | `#FFFFFF` | `#BE144D` |
| `=` | `#FFB020` | `#2B2024` | `#F59F00` |
| Disabled keys | `#E4D9CF` | `#756A6D` | No hover effect |

- Keys have 12px rounded corners and a soft warm shadow. A pressed key moves down 1px and its shadow shrinks. Disabled keys have no shadow.
- Transitions last about 100ms, and are turned off with `prefers-reduced-motion`.
- Operator symbols are larger than the digits.
- The focus ring (`:focus-visible`) is 3px solid `#2B2024` with a 2px offset, and is visible on every key.
- Display uses tabular numerals (`font-variant-numeric: tabular-nums`) so digits do not shift while typing, and has a subtle inner shadow.
- Long numbers shrink font size dynamically instead of overflowing or truncating.
- Error messages appear inside the display area without shifting the keypad layout at any width.
- The browser tab shows the title "Calculator" and an SVG favicon in the same palette.

## 7. Design decisions

| Decision | Alternative considered | Reason |
|---|---|---|
| One `calculate` endpoint | One endpoint per operation | All operations share the same request, response and errors. Adding one does not add a route |
| Go standard library `net/http` | Gin, Echo, Chi | One endpoint does not justify a dependency |
| `float64` | Decimal library | Enough for a general calculator, and it supports roots and fractional powers directly. A system handling money would need decimals or integer cents |
| API returns the unrounded result, UI formats it | Round in the backend | Rounding is a display concern. The API can return `0.30000000000000004` for 0.1 + 0.2, and the UI shows `0.3`. Tiny leftovers can still appear in chains such as 0.1 + 0.2 - 0.3 |
| Keypad with left-to-right chaining | Form with two fields; keypad with precedence | A keypad is what users expect from a calculator. Left-to-right chaining needs no expression parser and keeps one operation per request |
| `−` is the sign when a number is expected, and `±` is kept | `±` only, also enabled before the number; contextual `−` without `±`; `±` with a leading `−` that means 0 − X | With `±` only, users who type `−` first still fail, and `5 × − 3` still gives 2. Without `±`, the sign of a typed number cannot be corrected without deleting it. A leading `−` that means 0 − X was implemented and tested, but `− 2 √` showed 1.414, which was confusing. The chosen design is correct in every position, and what the user sees is what is calculated: `− 9 √` reports an error, as expected for a negative number. Accepted cost: `−` behaves differently from the other operators at the start and straight after an operator |
| `useReducer` with a pure reducer | Redux, React Query, several `useState` | The keypad rules are state transitions. A pure function can be tested without rendering anything |
| Go serves the built frontend in Docker | Two containers with Nginx | One image and one origin, so no CORS configuration. In development the Vite proxy does the same job |

## 8. Architecture

```
backend/
  cmd/server/            starts the server, and serves the built frontend if it is there
  internal/calculator/   arithmetic and its rules, no HTTP
  internal/httpapi/      JSON, validation, status codes
frontend/src/
  api/                   the only place that calls fetch
  components/            UI
  calculator/            keypad reducer, physical keyboard, and the hook that connects to the API
  lib/                   result formatting
Dockerfile               builds both and runs one server
```

The `calculator` package does not know about HTTP, so it can be tested with plain function calls and reused elsewhere.

## 9. Testing

- **Calculator:** table-driven tests for every operation and the numeric cases in section 5. Target: 100% coverage.
- **HTTP layer:** `httptest` for successful requests, every client error code and the error format.
- **Frontend:** Vitest for the reducer and formatting. React Testing Library for the key sequences in section 6, the physical keyboard, API errors and network failure. `fetch` is mocked.
- **Overall target:** at least 80% in each layer. Coverage is a guide. The cases in sections 5 and 6 matter more than the number.

The coverage summary is saved in `docs/coverage.md`, with the commands to reproduce it.

## 10. Definition of done

- [x] All operations work from the UI and through `curl`
- [x] Every case in sections 5 and 6 has a passing test
- [x] Tests, linters and builds pass in both layers
- [x] `docker build` and `docker run` start the complete application
- [x] The README instructions work from a fresh clone
- [x] The README includes setup, how to run, API examples and design decisions
- [x] `docs/coverage.md` and `PROMPTS.md` are up to date
