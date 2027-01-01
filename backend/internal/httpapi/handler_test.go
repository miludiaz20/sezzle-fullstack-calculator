package httpapi

import (
	"bytes"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
)

func send(method, path, body string) *httptest.ResponseRecorder {
	recorder := httptest.NewRecorder()
	request := httptest.NewRequest(method, path, strings.NewReader(body))
	NewHandler().ServeHTTP(recorder, request)
	return recorder
}

func assertJSON(t *testing.T, response *httptest.ResponseRecorder, wantStatus int, wantBody string) {
	t.Helper()
	if response.Code != wantStatus {
		t.Errorf("status = %d, want %d", response.Code, wantStatus)
	}
	if got := response.Header().Get("Content-Type"); got != "application/json" {
		t.Errorf("Content-Type = %q, want application/json", got)
	}
	if got := strings.TrimSpace(response.Body.String()); got != wantBody {
		t.Errorf("body = %s, want %s", got, wantBody)
	}
}

func TestHealth(t *testing.T) {
	assertJSON(t, send(http.MethodGet, "/health", ""), http.StatusOK, `{"status":"ok"}`)
}

func TestCalculateSuccess(t *testing.T) {
	tests := []struct {
		name string
		body string
		want string
	}{
		{"add", `{"operation":"add","a":2,"b":3}`, `{"result":5}`},
		{"subtract", `{"operation":"subtract","a":2,"b":5}`, `{"result":-3}`},
		{"multiply", `{"operation":"multiply","a":4,"b":2.5}`, `{"result":10}`},
		{"divide", `{"operation":"divide","a":10,"b":4}`, `{"result":2.5}`},
		{"power", `{"operation":"power","a":2,"b":10}`, `{"result":1024}`},
		{"sqrt", `{"operation":"sqrt","a":16}`, `{"result":4}`},
		{"percentage", `{"operation":"percentage","a":15,"b":200}`, `{"result":30}`},

		// SPEC.md section 5
		{"zero operand is not missing", `{"operation":"add","a":0,"b":5}`, `{"result":5}`},
		{"never returns -0", `{"operation":"multiply","a":0,"b":-5}`, `{"result":0}`},

		{"result is not rounded", `{"operation":"add","a":0.1,"b":0.2}`, `{"result":0.30000000000000004}`},
		{"null b counts as absent for sqrt", `{"operation":"sqrt","a":16,"b":null}`, `{"result":4}`},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			assertJSON(t, send(http.MethodPost, "/api/v1/calculate", test.body), http.StatusOK, test.want)
		})
	}
}

func TestCalculateErrors(t *testing.T) {
	tests := []struct {
		name       string
		body       string
		wantStatus int
		wantCode   string
	}{
		// SPEC.md section 5
		{"missing b", `{"operation":"add","a":5}`, 400, "MISSING_OPERAND"},
		{"operand is a string", `{"operation":"add","a":"5","b":1}`, 400, "INVALID_REQUEST"},
		{"operand too large for a float64", `{"operation":"add","a":1e999,"b":1}`, 400, "INVALID_REQUEST"},
		{"division by zero", `{"operation":"divide","a":5,"b":0}`, 422, "DIVISION_BY_ZERO"},
		{"negative square root", `{"operation":"sqrt","a":-4}`, 422, "NEGATIVE_SQUARE_ROOT"},
		{"zero to a negative power", `{"operation":"power","a":0,"b":-1}`, 422, "UNDEFINED_RESULT"},
		{"power that is not a real number", `{"operation":"power","a":-8,"b":0.5}`, 422, "UNDEFINED_RESULT"},
		{"result out of range", `{"operation":"power","a":10,"b":400}`, 422, "RESULT_OUT_OF_RANGE"},

		{"empty body", ``, 400, "INVALID_REQUEST"},
		{"malformed JSON", `{"operation":"add",`, 400, "INVALID_REQUEST"},
		{"unknown field", `{"operation":"add","a":1,"b":2,"c":3}`, 400, "INVALID_REQUEST"},
		{"data after the JSON", `{"operation":"add","a":1,"b":2} {}`, 400, "INVALID_REQUEST"},
		{"missing operation", `{"a":1,"b":2}`, 400, "UNKNOWN_OPERATION"},
		{"unknown operation", `{"operation":"modulo","a":1,"b":2}`, 400, "UNKNOWN_OPERATION"},
		{"unknown operation is reported before missing operands", `{"operation":"modulo"}`, 400, "UNKNOWN_OPERATION"},
		{"missing a", `{"operation":"add","b":5}`, 400, "MISSING_OPERAND"},
		{"null operand", `{"operation":"add","a":null,"b":5}`, 400, "MISSING_OPERAND"},
		{"sqrt without a", `{"operation":"sqrt"}`, 400, "MISSING_OPERAND"},
		{"sqrt with b", `{"operation":"sqrt","a":16,"b":2}`, 400, "UNEXPECTED_OPERAND"},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			response := send(http.MethodPost, "/api/v1/calculate", test.body)
			if response.Code != test.wantStatus {
				t.Errorf("status = %d, want %d", response.Code, test.wantStatus)
			}
			var body errorResponse
			if err := json.Unmarshal(response.Body.Bytes(), &body); err != nil {
				t.Fatalf("body %q is not valid JSON: %v", response.Body, err)
			}
			if body.Error.Code != test.wantCode {
				t.Errorf("code = %q, want %q", body.Error.Code, test.wantCode)
			}
			if body.Error.Message == "" {
				t.Error("message is empty")
			}
		})
	}
}

func TestBodySizeLimit(t *testing.T) {
	const addition = `{"operation":"add","a":2,"b":3}`
	// Spaces after the JSON are valid, so only the size makes the difference.
	bodyOfSize := func(size int) string {
		return addition + strings.Repeat(" ", size-len(addition))
	}

	t.Run("4 KB is accepted", func(t *testing.T) {
		response := send(http.MethodPost, "/api/v1/calculate", bodyOfSize(4096))
		assertJSON(t, response, http.StatusOK, `{"result":5}`)
	})

	t.Run("one more byte is rejected", func(t *testing.T) {
		response := send(http.MethodPost, "/api/v1/calculate", bodyOfSize(4097))
		assertJSON(t, response, http.StatusBadRequest,
			`{"error":{"code":"INVALID_REQUEST","message":"The request is not valid."}}`)
	})
}

func TestErrorFormat(t *testing.T) {
	response := send(http.MethodPost, "/api/v1/calculate", `{"operation":"divide","a":5,"b":0}`)
	assertJSON(t, response, http.StatusUnprocessableEntity,
		`{"error":{"code":"DIVISION_BY_ZERO","message":"Cannot divide by zero."}}`)
}

func TestUnexpectedErrorIsLoggedAndNotReturned(t *testing.T) {
	var logged bytes.Buffer
	log.SetOutput(&logged)
	t.Cleanup(func() { log.SetOutput(os.Stderr) })

	recorder := httptest.NewRecorder()
	writeError(recorder, errors.New("secret detail"))

	// The exact body also proves that the detail is not returned.
	assertJSON(t, recorder, http.StatusInternalServerError,
		`{"error":{"code":"INTERNAL_ERROR","message":"Something went wrong."}}`)
	if !strings.Contains(logged.String(), "secret detail") {
		t.Errorf("log = %q, want it to contain the error detail", logged.String())
	}
}
