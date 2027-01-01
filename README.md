# Full-stack calculator

A keypad calculator where a React + TypeScript frontend collects the input and a Go REST API performs every calculation. It supports addition, subtraction, multiplication, division, powers, square roots and percentages.

<img src="docs/screenshot.png" width="300" alt="The calculator in a browser: a display showing (-9) × on the upper line and 3 as the current number, above a keypad in pink, white and yellow on a beige background">

The quickest way to run it needs only Docker:

```sh
git clone https://github.com/miludiaz20/sezzle-fullstack-calculator.git
cd sezzle-fullstack-calculator
docker build -t calculator .
docker run --rm -p 8080:8080 calculator
```

Then open http://localhost:8080.

## Two behaviours to know

- **Operations run from left to right, without precedence**, like a basic desk calculator: `2 + 3 × 4 =` gives 20, not 14.
- **`% of` means "a% of b"**: `15 % of 200 =` gives 30.

## Development

You need Go 1.27 or later and Node (tested with version 24). Use two terminals, both starting at the root of the repository.

```sh
cd backend
go run ./cmd/server      # API on http://localhost:8080
```

```sh
cd frontend
npm ci                   # installs the exact versions of the lockfile
npm run dev              # UI on http://localhost:5173, forwards /api to the API
```

Then open http://localhost:5173. If PowerShell says that running scripts is disabled, use `npm.cmd` instead of `npm`.

## Tests

| Run from | Command | Checks |
|---|---|---|
| `backend/` | `go test ./... -cover` | Tests and coverage |
| `backend/` | `gofmt -l .` and `go vet ./...` | Format and common mistakes. Both print nothing |
| `frontend/` | `npm test -- --run --coverage` | Tests and coverage |
| `frontend/` | `npm run lint` and `npm run build` | Lint, types and production build |

| Layer | Statements covered |
|---|---|
| Backend | 95.2% (the `calculator` package: 100%) |
| Frontend | 94.3% |

[docs/coverage.md](docs/coverage.md) has the details, including what is not covered and why.

## API

`POST /api/v1/calculate` runs one operation: `add`, `subtract`, `multiply`, `divide`, `power`, `percentage` or `sqrt`. All of them take `a` and `b`, except `sqrt`, which takes only `a`. `GET /health` returns `{"status":"ok"}`.

```sh
curl -X POST http://localhost:8080/api/v1/calculate -H 'Content-Type: application/json' -d '{"operation":"divide","a":10,"b":4}'
# 200 {"result":2.5}

curl -X POST http://localhost:8080/api/v1/calculate -H 'Content-Type: application/json' -d '{"operation":"divide","a":5,"b":0}'
# 422 {"error":{"code":"DIVISION_BY_ZERO","message":"Cannot divide by zero."}}
```

These work in Bash, including Git Bash on Windows. In Windows PowerShell:

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:8080/api/v1/calculate -ContentType 'application/json' -Body '{"operation":"divide","a":10,"b":4}'
```

| Status | Code | When |
|---|---|---|
| 400 | `INVALID_REQUEST` | Malformed JSON, wrong types, unknown fields, a number too large, or a body larger than 4 KB |
| 400 | `UNKNOWN_OPERATION` | `operation` is missing or not supported |
| 400 | `MISSING_OPERAND` | A required operand is absent or `null` |
| 400 | `UNEXPECTED_OPERAND` | `b` is sent with `sqrt` |
| 422 | `DIVISION_BY_ZERO` | Division by 0 |
| 422 | `NEGATIVE_SQUARE_ROOT` | Square root of a negative number |
| 422 | `UNDEFINED_RESULT` | A power with no real result, such as (-8)^0.5 |
| 422 | `RESULT_OUT_OF_RANGE` | The result is too large |
| 500 | `INTERNAL_ERROR` | Unexpected failure. The details are only logged |

## Project structure

| Folder | Content |
|---|---|
| `backend/cmd/server/` | Starts the server, and serves the built frontend in Docker |
| `backend/internal/calculator/` | The arithmetic and its rules, with no HTTP |
| `backend/internal/httpapi/` | JSON, request validation and status codes |
| `frontend/src/api/` | The only place that calls the API |
| `frontend/src/calculator/` | The keypad rules (a pure reducer), the physical keyboard, and the hook that connects to the API |
| `frontend/src/components/` | The display and the keypad |
| `frontend/src/lib/` | Result formatting |
| `docs/` | The coverage report and the screenshot |

## Design decisions

| Decision | Reason | Cost |
|---|---|---|
| Chained operations run from left to right | Familiar from basic calculators, needs no expression parser, and keeps one operation per request | 2 + 3 × 4 gives 20, while calculators with precedence give 14 |
| All the arithmetic is in Go, one operation per request | One place for the rules, and the API knows nothing about the keypad | Every operation needs the server, even 2 + 3 |
| One endpoint for all operations | They share the same request, response and errors | The operands allowed depend on the operation, so the code has to check them |
| Go standard library only | One endpoint does not justify a framework | The JSON checks and error responses are written by hand |
| `float64` numbers | Enough for a general calculator, with roots and powers built in | Small rounding errors, so it is not suitable for money |
| The API returns unrounded results and the UI rounds them | Chains keep full precision: `1 ÷ 3 × 3 =` gives 1 | API clients see values such as 0.30000000000000004 |
| The keypad rules are a pure reducer | Every rule is tested without a browser or server | More code than a few `useState` calls |
| `−` is a sign when a number is expected | `5 × − 3 =` gives -15. At first it gave 2, which I found by testing by hand | After an operator, `−` cannot replace it. Press `⌫` first |
| Go serves the built frontend in Docker | One small image, and no CORS configuration | The UI and the API are deployed together |

[SPEC.md](SPEC.md) has the full behaviour, and section 7 has the alternatives considered.

## Known limitations and possible improvements

- On some keyboard layouts, such as Spanish, the browser may not report `^` as a normal key. Use the `xʸ` button instead.
- All keys are disabled while a request is in progress, for 10 seconds at most if the server does not answer.
- Unknown routes and wrong methods return Go's plain text 404 and 405, not the JSON error format.
- The screen reader announcements have automated tests, but were not checked with a real screen reader.
- Next steps: run the checks automatically on every push, and add end-to-end tests that use the real API. The frontend tests mock it.

## How AI was used

I used Claude in two ways. In a chat, I analysed the assignment, drafted SPEC.md and CLAUDE.md, and compared design options. Then Claude Code wrote the code, the tests and most of the documentation, following a plan I approved. The work was split into small steps, and I reviewed each one before it was committed.

Testing by hand changed the result several times. For example, I found the `5 × − 3` problem, a confusing `− 2 √` and an inconsistent backspace, and decided the new rules for each.

[PROMPTS.md](PROMPTS.md) has the Claude Code prompts, word for word, and a translated selection of the planning messages from the chat.
