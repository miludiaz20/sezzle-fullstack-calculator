// Package httpapi exposes the calculator over HTTP. It handles JSON, request
// validation and status codes, and does no arithmetic.
package httpapi

import (
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"

	"github.com/miludiaz20/sezzle-fullstack-calculator/backend/internal/calculator"
)

// A valid request needs about 100 bytes, so this is more than enough.
const maxBodyBytes = 4 * 1024

type calculateRequest struct {
	Operation calculator.Operation `json:"operation"`
	// Pointers tell a missing operand (nil) apart from zero.
	A *float64 `json:"a"`
	B *float64 `json:"b"`
}

type calculateResponse struct {
	Result float64 `json:"result"`
}

type healthResponse struct {
	Status string `json:"status"`
}

// NewHandler returns the routes of the API.
func NewHandler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", handleHealth)
	mux.HandleFunc("POST /api/v1/calculate", handleCalculate)
	return mux
}

func handleHealth(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, healthResponse{Status: "ok"})
}

func handleCalculate(w http.ResponseWriter, r *http.Request) {
	request, err := decodeRequest(http.MaxBytesReader(w, r.Body, maxBodyBytes))
	if err != nil {
		writeError(w, err)
		return
	}

	a, b, err := request.operands()
	if err != nil {
		writeError(w, err)
		return
	}

	result, err := calculator.Calculate(request.Operation, a, b)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, calculateResponse{Result: result})
}

func decodeRequest(body io.Reader) (calculateRequest, error) {
	decoder := json.NewDecoder(body)
	decoder.DisallowUnknownFields()

	var request calculateRequest
	if err := decoder.Decode(&request); err != nil {
		return calculateRequest{}, errInvalidRequest
	}
	// Decode stops after the first JSON value, so anything but the end of the
	// body means the request is malformed.
	if _, err := decoder.Token(); !errors.Is(err, io.EOF) {
		return calculateRequest{}, errInvalidRequest
	}
	return request, nil
}

// operands checks that the request has exactly the operands its operation
// needs. For an operation with one operand, b is 0.
func (request calculateRequest) operands() (a, b float64, err error) {
	count, err := request.Operation.OperandCount()
	if err != nil {
		return 0, 0, err
	}
	if request.A == nil || (count == 2 && request.B == nil) {
		return 0, 0, errMissingOperand
	}
	if count == 1 {
		if request.B != nil {
			return 0, 0, errUnexpectedOperand
		}
		return *request.A, 0, nil
	}
	return *request.A, *request.B, nil
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	// The status is already sent, so a failure can only be logged.
	if err := json.NewEncoder(w).Encode(body); err != nil {
		log.Printf("writing response: %v", err)
	}
}
