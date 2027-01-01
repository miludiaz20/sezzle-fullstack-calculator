
# CLAUDE.md

Full-stack calculator: Go REST API and React + TypeScript frontend. It is a technical assignment with a 2–4 hour budget, so prefer the simplest solution that is correct.

`SPEC.md` is the source of truth for behaviour, the API contract and scope. Read it before planning or changing code. If a request conflicts with it, or it leaves something open, stop and ask.

## Stack

- Backend: Go, standard library only
- Frontend: React, TypeScript in strict mode, Vite, plain CSS
- Tests: Go `testing` and `httptest`; Vitest and React Testing Library
- Approved development packages: jsdom, `@testing-library/dom`, `user-event` and `jest-dom`, `@vitest/coverage-v8`, and ESLint with its TypeScript and React Hooks plugins
- TypeScript stays on 6.0 until `typescript-eslint` supports version 7
- Ask before adding any dependency not listed here, and say why it is needed.

## Commands

Run from `backend/`:

- `go run ./cmd/server` starts the API on port 8080
- `go test ./... -cover` runs the tests
- `gofmt -l .` and `go vet ./...` must report nothing

Run from `frontend/`:

- `npm run dev` starts the UI and proxies `/api` to port 8080
- `npm test -- --run` runs the tests once
- `npm run lint` and `npm run build` must pass

Run from the root:

- `docker build -t calculator .` builds the image
- `docker run --rm -p 8080:8080 calculator` runs the whole application on port 8080

If a command changes, update this section.

## Architecture rules

- `internal/calculator` contains all the arithmetic and never imports `net/http` or `encoding/json`.
- `internal/httpapi` handles JSON, request validation and status codes. It does no arithmetic.
- The frontend never calculates a result. It always calls the API.
- Only `frontend/src/api/` calls `fetch`.
- Keypad rules live in a pure reducer in `frontend/src/calculator/`. It has no React imports and no side effects.
- Chaining is a frontend concern. Each request contains one operation, evaluated left to right without precedence.

## Code rules

- Return errors as values and match them with `errors.Is`. Do not use `panic` for expected errors.
- Decode operands as `*float64`, so a missing operand can be told apart from zero.
- Do not use `any` in TypeScript.
- Pass the unrounded API result to the next operation. Round only for display.
- Use descriptive names. Comments explain why, not what.
- Do not add abstractions, configuration or features that `SPEC.md` does not ask for.

## Workflow

- Work on one step of the agreed plan at a time, then stop for review.
- Write tests in the same step as the code they cover.
- Before calling a step done, run the tests and linters for the layer you changed and report the actual result.
- Never weaken or delete a test to make it pass. Explain the failure instead.
- At the end of each step, summarise what changed and explain any non-obvious Go or React choice in a few sentences.
- Do not commit or push unless asked. When asked, use small commits with Conventional Commits messages, such as `feat(api): add calculate endpoint`.

## Documentation

- Write code, comments, commits and documentation in English.
- After each step, append the user's prompt to `PROMPTS.md`, word for word, with a one-line note of what it produced.
- Update `README.md` when setup, commands or the API change.
