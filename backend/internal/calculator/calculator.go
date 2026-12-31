// Package calculator contains the arithmetic and its rules. It knows nothing
// about HTTP or JSON.
package calculator

import (
	"errors"
	"math"
)

// Operation identifies a calculation. The values are part of the API contract.
type Operation string

const (
	Add        Operation = "add"
	Subtract   Operation = "subtract"
	Multiply   Operation = "multiply"
	Divide     Operation = "divide"
	Power      Operation = "power"
	SquareRoot Operation = "sqrt"
	Percentage Operation = "percentage"
)

var (
	ErrUnknownOperation   = errors.New("unknown operation")
	ErrDivisionByZero     = errors.New("division by zero")
	ErrNegativeSquareRoot = errors.New("square root of a negative number")
	ErrUndefinedResult    = errors.New("result is undefined")
	ErrResultOutOfRange   = errors.New("result is out of range")
)

// OperandCount returns how many operands the operation needs, or
// ErrUnknownOperation if the operation does not exist.
func (operation Operation) OperandCount() (int, error) {
	switch operation {
	case SquareRoot:
		return 1, nil
	case Add, Subtract, Multiply, Divide, Power, Percentage:
		return 2, nil
	default:
		return 0, ErrUnknownOperation
	}
}

// Calculate runs one operation and returns the unrounded result. SquareRoot
// uses only a and ignores b.
func Calculate(operation Operation, a, b float64) (float64, error) {
	switch operation {
	case Add:
		return checkResult(a + b)
	case Subtract:
		return checkResult(a - b)
	case Multiply:
		return checkResult(a * b)
	case Divide:
		if b == 0 {
			return 0, ErrDivisionByZero
		}
		return checkResult(a / b)
	case Power:
		// math.Pow returns infinity here, which checkResult would report as out
		// of range. It is really a division by zero.
		if a == 0 && b < 0 {
			return 0, ErrUndefinedResult
		}
		return checkResult(math.Pow(a, b))
	case SquareRoot:
		if a < 0 {
			return 0, ErrNegativeSquareRoot
		}
		return checkResult(math.Sqrt(a))
	case Percentage:
		return checkResult(percentageOf(a, b))
	default:
		return 0, ErrUnknownOperation
	}
}

// percentageOf returns a% of b.
func percentageOf(a, b float64) float64 {
	product := a * b
	if math.IsInf(product, 0) {
		// The product can overflow even when the final result fits, so divide
		// first. This is not the default because it rounds differently.
		return a / 100 * b
	}
	return product / 100
}

// checkResult rejects values that JSON cannot represent and turns -0 into 0.
func checkResult(result float64) (float64, error) {
	switch {
	case math.IsNaN(result):
		return 0, ErrUndefinedResult
	case math.IsInf(result, 0):
		return 0, ErrResultOutOfRange
	case result == 0:
		// -0 == 0 is true, so this also catches -0.
		return 0, nil
	default:
		return result, nil
	}
}
