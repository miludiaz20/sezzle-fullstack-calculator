package main

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const page = "<title>Calculator</title>"

func TestNewHandler(t *testing.T) {
	folder := t.TempDir()
	if err := os.WriteFile(filepath.Join(folder, "index.html"), []byte(page), 0o600); err != nil {
		t.Fatal(err)
	}
	missingFolder := filepath.Join(folder, "missing")

	const addition = `{"operation":"add","a":2,"b":3}`
	tests := []struct {
		name         string
		staticFolder string
		method       string
		path         string
		body         string
		wantStatus   int
		wantBody     string
	}{
		{"page", folder, http.MethodGet, "/", "", 200, page},
		{"unknown file", folder, http.MethodGet, "/nope", "", 404, "404 page not found"},
		{"health", folder, http.MethodGet, "/health", "", 200, `{"status":"ok"}`},
		{"calculation", folder, http.MethodPost, "/api/v1/calculate", addition, 200, `{"result":5}`},
		{"unknown API path", folder, http.MethodGet, "/api/nope", "", 404, "404 page not found"},
		{"wrong method", folder, http.MethodGet, "/api/v1/calculate", "", 405, "Method Not Allowed"},

		{"API without the static folder", missingFolder, http.MethodPost, "/api/v1/calculate", addition, 200, `{"result":5}`},
		{"page without the static folder", missingFolder, http.MethodGet, "/", "", 404, "404 page not found"},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			recorder := httptest.NewRecorder()
			request := httptest.NewRequest(test.method, test.path, strings.NewReader(test.body))
			newHandler(test.staticFolder).ServeHTTP(recorder, request)

			if recorder.Code != test.wantStatus {
				t.Errorf("status = %d, want %d", recorder.Code, test.wantStatus)
			}
			if got := strings.TrimSpace(recorder.Body.String()); got != test.wantBody {
				t.Errorf("body = %q, want %q", got, test.wantBody)
			}
		})
	}
}
