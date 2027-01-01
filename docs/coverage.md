# Test coverage

Measured on 1 January 2027. The target in [SPEC.md](../SPEC.md) is at least 80% in each layer, and 100% in the `calculator` package.

## Backend

Run from `backend/`. The quotes are needed in PowerShell.

```sh
go test ./... "-coverprofile=coverage.out"
go tool cover "-func=coverage.out"
```

| Package | Statements |
|---|---|
| `internal/calculator` | 100.0% |
| `internal/httpapi` | 97.8% |
| `cmd/server` | 66.7% |
| **Total** | **95.2%** |

**Not covered:**

- `main` in `cmd/server`. It only sets the timeouts and starts the server, so it was checked by running it. The routes it uses are tested.
- One line in `writeJSON` that logs a failure to send the response, for example when the client disconnects.

## Frontend

Run from `frontend/`:

```sh
npm test -- --run --coverage
```

| Files | Statements | Branches | Functions | Lines |
|---|---|---|---|---|
| `calculatorReducer.ts` | 97.56% | 97.97% | 100% | 97.56% |
| The rest of `api/`, `calculator/`, `components/` and `lib/` | 100% | 100% | 100% | 100% |
| `App.tsx` and `main.tsx` | 0% | see below | see below | 0% |
| **Total** | **94.30%** | **97.46%** | **97.61%** | **94.26%** |

**Not covered:**

- `main.tsx` and `App.tsx`. They only put the calculator on the page, so they were checked by opening it. They have almost no branches or functions.
- Two `return state` lines in the reducer. `isKeyEnabled` already blocks those cases, but TypeScript needs the checks.

## What these numbers do not show

- The frontend tests mock the API, so they prove which requests are sent, not that both layers work together. That was checked by hand and with temporary browser scripts, which are not in the repository.
- The tests run in jsdom, which does not calculate layout. The 320 px layout, the colours and the font sizes were checked in a real browser.
- Coverage shows which lines ran, not whether the behaviour is right. Every case in sections 5 and 6 of `SPEC.md` has its own test, and that matters more than the percentage.
