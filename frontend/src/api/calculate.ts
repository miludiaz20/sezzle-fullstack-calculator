export type BinaryOperation =
  | 'add'
  | 'subtract'
  | 'multiply'
  | 'divide'
  | 'power'
  | 'percentage'

export type CalculationRequest =
  | { operation: BinaryOperation; a: number; b: number }
  | { operation: 'sqrt'; a: number }
