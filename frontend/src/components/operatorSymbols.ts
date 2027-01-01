import type { BinaryOperation } from '../api/calculate'

/** Shared, so the key and the pending operation always show the same symbol. */
export const operatorSymbols: Record<BinaryOperation, string> = {
  add: '+',
  subtract: '−',
  multiply: '×',
  divide: '÷',
  power: 'xʸ',
  percentage: '% of',
}
