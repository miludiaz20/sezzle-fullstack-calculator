# sezzle-fullstack-calculator
Full-stack calculator application built with a Go REST API backend and a React + TypeScript frontend

## Run with Docker

Requires only Docker. Run these from the root of the repository:

```sh
docker build -t calculator .
docker run --rm -p 8080:8080 calculator
```

Then open http://localhost:8080. One server provides both the UI and the API.

To run the two parts separately for development, use the next two sections.

## Backend

Requires Go 1.27 or later. Run these from `backend/`:

```sh
go run ./cmd/server      # starts the API on http://localhost:8080
go test ./... -cover     # runs the tests
```

## Frontend

Tested with Node 24. Run these from `frontend/`:

```sh
npm install              # installs the dependencies
npm run dev              # starts the UI on http://localhost:5173
npm test -- --run        # runs the tests once
npm run lint
npm run build
```

Start the backend too: the development server forwards `/api` to port 8080.

If PowerShell says that running scripts is disabled, use `npm.cmd` instead of `npm`, or use Git Bash.

## Keyboard

Digits, `.` or `,`, `+ - * / ^`, Enter or `=` for `=`, Escape for `C`, and Backspace. Space activates the focused button.

Holding a key repeats it only for digits and Backspace.

**Known limitation:** On some keyboard layouts, such as Spanish, the browser may not report `^` as a normal key. Use the `xʸ` button instead.

## API

The examples use a POSIX shell. On Windows, run them in Git Bash.

```sh
curl http://localhost:8080/health
# 200 {"status":"ok"}

curl -X POST http://localhost:8080/api/v1/calculate -d '{"operation":"divide","a":10,"b":4}'
# 200 {"result":2.5}

curl -X POST http://localhost:8080/api/v1/calculate -d '{"operation":"sqrt","a":16}'
# 200 {"result":4}

curl -X POST http://localhost:8080/api/v1/calculate -d '{"operation":"add","a":5}'
# 400 {"error":{"code":"MISSING_OPERAND","message":"A required operand is missing."}}

curl -X POST http://localhost:8080/api/v1/calculate -d '{"operation":"divide","a":5,"b":0}'
# 422 {"error":{"code":"DIVISION_BY_ZERO","message":"Cannot divide by zero."}}
```

Operations: `add`, `subtract`, `multiply`, `divide`, `power`, `sqrt` (only `a`) and `percentage` (`a`% of `b`). [SPEC.md](SPEC.md) section 4 lists every error code.

## Design decisions

[SPEC.md](SPEC.md) section 7 lists every decision with the alternatives considered.

### Negative numbers

Testing the keypad by hand showed two problems. `−` was disabled until a number was entered, so a negative number could not be typed in the natural order. And `5 × − 3 =` silently gave 2, because `−` replaced `×`.

The rule is now: if the user has entered a number or has a result, `−` subtracts. If a number is expected, `−` is its sign. So `5 × − 3 =` gives -15, `5 − − 3 =` gives 8, and `− 5` at the start is simply the number -5.

`±` remains because it corrects the sign of a number that is already typed, without deleting it. It can also be pressed before the number, for users who expect that order.
