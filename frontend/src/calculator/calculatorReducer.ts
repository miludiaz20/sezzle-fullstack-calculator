import type { BinaryOperation, CalculationRequest } from '../api/calculate'

const MAX_ENTRY_DIGITS = 15

/**
 * The number on the display. An entry is kept as text because a number cannot
 * represent what the user is still typing, such as "1." or "0.0".
 */
export type Operand =
  | { kind: 'entry'; text: string }
  | { kind: 'result'; value: number }

export interface CalculatorState {
  pending: { operation: BinaryOperation; firstOperand: number } | null
  /** null means that no number has been entered. */
  current: Operand | null
  inFlight: {
    request: CalculationRequest
    /** The key that caused the request. It decides what to do with the result. */
    trigger: BinaryOperation | 'sqrt' | 'equals'
  } | null
  errorMessage: string | null
}

export type Digit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'

export type KeyAction =
  | { type: 'digit'; digit: Digit }
  | { type: 'decimalPoint' }
  | { type: 'toggleSign' }
  | { type: 'backspace' }
  | { type: 'clear' }

export const initialState: CalculatorState = {
  pending: null,
  current: null,
  inFlight: null,
  errorMessage: null,
}

/** Used by the reducer and by the buttons, so both follow the same rules. */
export function isKeyEnabled(state: CalculatorState, key: KeyAction): boolean {
  switch (key.type) {
    case 'toggleSign':
      return state.current !== null
    case 'backspace':
      // A result was not typed, so it cannot be edited digit by digit.
      return state.current?.kind === 'entry'
    case 'digit':
    case 'decimalPoint':
    case 'clear':
      return true
  }
}

export function calculatorReducer(state: CalculatorState, action: KeyAction): CalculatorState {
  if (!isKeyEnabled(state, action)) {
    return state
  }

  switch (action.type) {
    case 'digit':
      return withEntry(state, appendDigit(entryText(state.current), action.digit))
    case 'decimalPoint':
      return withEntry(state, appendDecimalPoint(entryText(state.current)))
    case 'toggleSign':
      return { ...state, current: state.current && toggleSign(state.current) }
    case 'backspace':
      return withEntry(state, entryText(state.current).slice(0, -1))
    case 'clear':
      return initialState
  }
}

/** Returns "" when there is no entry, so typing after a result starts a new number. */
function entryText(current: Operand | null): string {
  return current?.kind === 'entry' ? current.text : ''
}

function withEntry(state: CalculatorState, text: string): CalculatorState {
  // Backspace can leave nothing, or only the sign. Neither is a number.
  const hasNumber = text !== '' && text !== '-'
  return { ...state, current: hasNumber ? { kind: 'entry', text } : null }
}

function appendDigit(text: string, digit: Digit): string {
  if (text === '0' || text === '-0') {
    // Replace the leading zero, so "0" then "5" is "5" and not "05".
    return text.replace('0', digit)
  }
  const digitCount = text.replace(/\D/g, '').length
  return digitCount < MAX_ENTRY_DIGITS ? text + digit : text
}

function appendDecimalPoint(text: string): string {
  if (text === '') {
    return '0.'
  }
  return text.includes('.') ? text : `${text}.`
}

function toggleSign(operand: Operand): Operand {
  if (operand.kind === 'result') {
    return { kind: 'result', value: -operand.value }
  }
  const { text } = operand
  return { kind: 'entry', text: text.startsWith('-') ? text.slice(1) : `-${text}` }
}
