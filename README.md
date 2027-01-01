# sezzle-fullstack-calculator
Full-stack calculator application built with a Go REST API backend and a React + TypeScript frontend

## Backend

Requires Go 1.27 or later. Run these from `backend/`:

```sh
go run ./cmd/server      # starts the API on http://localhost:8080
go test ./... -cover     # runs the tests
```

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
