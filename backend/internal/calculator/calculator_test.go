package calculator

import (
	"errors"
	"math"
	"testing"
)

func TestCalculate(t *testing.T) {
	tests := []struct {
		name      string
		operation Operation
		a, b      float64
		want      float64
	}{
		{"add", Add, 2, 3, 5},
		{"add returns the unrounded result", Add, 0.1, 0.2, 0.30000000000000004},
		{"subtract", Subtract, 2, 5, -3},
		{"multiply", Multiply, 4, 2.5, 10},
		{"divide", Divide, 10, 4, 2.5},
		{"power", Power, 2, 10, 1024},
		{"square root", SquareRoot, 16, 0, 4},
		{"square root ignores b", SquareRoot, 16, 99, 4},

		// SPEC.md section 5
		{"zero divided by a number", Divide, 0, 5, 0},
		{"zero times a negative number", Multiply, 0, -5, 0},
		{"square root of zero", SquareRoot, 0, 0, 0},
		{"zero to the power of zero", Power, 0, 0, 1},
		{"negative exponent", Power, 2, -1, 0.5},
		{"percentage", Percentage, 15, 200, 30},

		{"percentage whose product overflows but result fits", Percentage, 1e308, 100, 1e308},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			got, err := Calculate(test.operation, test.a, test.b)
			if err != nil {
				t.Fatalf("Calculate(%q, %v, %v) returned error %v", test.operation, test.a, test.b, err)
			}
			if got != test.want {
				t.Errorf("Calculate(%q, %v, %v) = %v, want %v", test.operation, test.a, test.b, got, test.want)
			}
			// -0 == 0 is true, so the comparison above cannot detect -0.
			if got == 0 && math.Signbit(got) {
				t.Errorf("Calculate(%q, %v, %v) = -0, want 0", test.operation, test.a, test.b)
			}
		})
	}
}

func TestCalculateErrors(t *testing.T) {
	tests := []struct {
		name      string
		operation Operation
		a, b      float64
		want      error
	}{
		// SPEC.md section 5
		{"division by zero", Divide, 5, 0, ErrDivisionByZero},
		{"square root of a negative number", SquareRoot, -4, 0, ErrNegativeSquareRoot},
		{"zero to a negative power", Power, 0, -1, ErrUndefinedResult},
		{"negative base with a fractional exponent", Power, -8, 0.5, ErrUndefinedResult},
		{"power too large", Power, 10, 400, ErrResultOutOfRange},

		{"zero divided by zero", Divide, 0, 0, ErrDivisionByZero},
		{"multiplication too large", Multiply, 1e308, 10, ErrResultOutOfRange},
		{"negative result too large", Multiply, -1e308, 10, ErrResultOutOfRange},
		{"percentage too large", Percentage, 1e308, 1000, ErrResultOutOfRange},
		{"unknown operation", Operation("modulo"), 5, 2, ErrUnknownOperation},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			_, err := Calculate(test.operation, test.a, test.b)
			if !errors.Is(err, test.want) {
				t.Errorf("Calculate(%q, %v, %v) returned error %v, want %v", test.operation, test.a, test.b, err, test.want)
			}
		})
	}
}

func TestOperandCount(t *testing.T) {
	tests := []struct {
		operation Operation
		want      int
		wantErr   error
	}{
		{Add, 2, nil},
		{Subtract, 2, nil},
		{Multiply, 2, nil},
		{Divide, 2, nil},
		{Power, 2, nil},
		{Percentage, 2, nil},
		{SquareRoot, 1, nil},
		{Operation("modulo"), 0, ErrUnknownOperation},
		{Operation(""), 0, ErrUnknownOperation},
	}

	for _, test := range tests {
		t.Run(string(test.operation), func(t *testing.T) {
			got, err := test.operation.OperandCount()
			if got != test.want || !errors.Is(err, test.wantErr) {
				t.Errorf("OperandCount() = %v, %v, want %v, %v", got, err, test.want, test.wantErr)
			}
		})
	}
}
