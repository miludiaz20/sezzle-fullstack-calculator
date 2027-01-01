// Command server starts the calculator API.
package main

import (
	"log"
	"net/http"

	"github.com/miludiaz20/sezzle-fullstack-calculator/backend/internal/httpapi"
)

const address = ":8080"

func main() {
	log.Printf("listening on %s", address)
	// ListenAndServe only returns when the server cannot start or stops.
	log.Fatal(http.ListenAndServe(address, httpapi.NewHandler()))
}
