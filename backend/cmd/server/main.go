// Command server starts the calculator API and serves the built frontend.
package main

import (
	"log"
	"net/http"

	"github.com/miludiaz20/sezzle-fullstack-calculator/backend/internal/httpapi"
)

const (
	address = ":8080"
	// Only the Docker image has this folder. In development Vite serves the
	// frontend, and a missing folder only means that these paths return 404.
	staticFolder = "static"
)

func main() {
	log.Printf("listening on %s", address)
	// ListenAndServe only returns when the server cannot start or stops.
	log.Fatal(http.ListenAndServe(address, newHandler(staticFolder)))
}

// newHandler sends API paths to the API and everything else to the static files.
// The most specific pattern wins, so an unknown /api path is an API error and
// never a page.
func newHandler(staticFolder string) http.Handler {
	api := httpapi.NewHandler()

	mux := http.NewServeMux()
	mux.Handle("/api/", api)
	mux.Handle("/health", api)
	mux.Handle("/", http.FileServer(http.Dir(staticFolder)))
	return mux
}
