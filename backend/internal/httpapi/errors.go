package httpapi

import (
	"errors"
	"log"
	"net/http"

	"github.com/miludiaz20/sezzle-fullstack-calculator/backend/internal/calculator"
)

// These describe a wrong request. Errors about the calculation itself come
// from the calculator package.
var (
	errInvalidRequest    = errors.New("invalid request")
	errMissingOperand    = errors.New("missing operand")
	errUnexpectedOperand = errors.New("unexpected operand")
)

type errorBody struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

type errorResponse struct {
	Error errorBody `json:"error"`
}

// expectedErrors defines the response for every error a client can cause.
var expectedErrors = []struct {
	err    error
	status int
	body   errorBody
}{
	{errInvalidRequest, http.StatusBadRequest,
		errorBody{"INVALID_REQUEST", "The request is not valid."}},
	{calculator.ErrUnknownOperation, http.StatusBadRequest,
		errorBody{"UNKNOWN_OPERATION", "The operation is missing or not supported."}},
	{errMissingOperand, http.StatusBadRequest,
		errorBody{"MISSING_OPERAND", "A required operand is missing."}},
	{errUnexpectedOperand, http.StatusBadRequest,
		errorBody{"UNEXPECTED_OPERAND", "Square root takes only one operand."}},
	{calculator.ErrDivisionByZero, http.StatusUnprocessableEntity,
		errorBody{"DIVISION_BY_ZERO", "Cannot divide by zero."}},
	{calculator.ErrNegativeSquareRoot, http.StatusUnprocessableEntity,
		errorBody{"NEGATIVE_SQUARE_ROOT", "Cannot take the square root of a negative number."}},
	{calculator.ErrUndefinedResult, http.StatusUnprocessableEntity,
		errorBody{"UNDEFINED_RESULT", "The result is undefined."}},
	{calculator.ErrResultOutOfRange, http.StatusUnprocessableEntity,
		errorBody{"RESULT_OUT_OF_RANGE", "The result is too large."}},
}

func writeError(w http.ResponseWriter, err error) {
	for _, expected := range expectedErrors {
		if errors.Is(err, expected.err) {
			writeJSON(w, expected.status, errorResponse{expected.body})
			return
		}
	}

	// The details may reveal internals, so they go to the log and not to the client.
	log.Printf("unexpected error: %v", err)
	writeJSON(w, http.StatusInternalServerError,
		errorResponse{errorBody{"INTERNAL_ERROR", "Something went wrong."}})
}
