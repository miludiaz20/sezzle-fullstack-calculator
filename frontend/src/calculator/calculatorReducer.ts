import type { BinaryOperation, CalculationRequest } from '../api/calculate'

const MAX_ENTRY_DIGITS = 15

export const SERVER_UNAVAILABLE_MESSAGE = 'Cannot reach the server. Press the key again to retry.'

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
  | { type: 'operator'; operation: BinaryOperation }
  | { type: 'squareRoot' }
  | { type: 'equals' }
  | { type: 'backspace' }
  | { type: 'clear' }

export type ResponseAction =
  | { type: 'calculationSucceeded'; result: number }
  /** The API answered that the calculation is not possible. */
  | { type: 'calculationRejected'; message: string }
  /** There was no usable answer, so the same request can be tried again. */
  | { type: 'serverUnavailable' }

export type CalculatorAction = KeyAction | ResponseAction

export const initialState: CalculatorState = {
  pending: null,
  current: null,
  inFlight: null,
  errorMessage: null,
}

/** Used by the reducer and by the buttons, so both follow the same rules. */
export function isKeyEnabled(state: CalculatorState, key: KeyAction): boolean {
  if (state.inFlight) {
    // Requests must not overlap, so every key waits for the response.
    return false
  }

  switch (key.type) {
    case 'toggleSign':
    case 'squareRoot':
      return state.current !== null
    case 'operator':
      // Without a current number, the key replaces the pending operator.
      return state.current !== null || state.pending !== null
    case 'equals':
      return state.current !== null && state.pending !== null
    case 'backspace':
      // A result was not typed, so it cannot be edited digit by digit.
      return state.current?.kind === 'entry'
    case 'digit':
    case 'decimalPoint':
    case 'clear':
      return true
  }
}

export function calculatorReducer(
  state: CalculatorState,
  action: CalculatorAction,
): CalculatorState {
  switch (action.type) {
    case 'calculationSucceeded':
      return applyResult(state, action.result)
    case 'calculationRejected':
      return state.inFlight ? { ...initialState, errorMessage: action.message } : state
    case 'serverUnavailable':
      // `pending` and `current` have not changed since the key was pressed, so
      // pressing it again builds the same request.
      return state.inFlight
        ? { ...state, inFlight: null, errorMessage: SERVER_UNAVAILABLE_MESSAGE }
        : state
    default:
      return isKeyEnabled(state, action)
        ? pressKey({ ...state, errorMessage: null }, action)
        : state
  }
}

function pressKey(state: CalculatorState, action: KeyAction): CalculatorState {
  switch (action.type) {
    case 'digit':
      return withEntry(state, appendDigit(entryText(state.current), action.digit))
    case 'decimalPoint':
      return withEntry(state, appendDecimalPoint(entryText(state.current)))
    case 'toggleSign':
      return { ...state, current: state.current && toggleSign(state.current) }
    case 'operator':
      return pressOperator(state, action.operation)
    case 'squareRoot':
      return pressSquareRoot(state)
    case 'equals':
      return requestPending(state, 'equals')
    case 'backspace':
      return withEntry(state, entryText(state.current).slice(0, -1))
    case 'clear':
      return initialState
  }
}

function pressOperator(state: CalculatorState, operation: BinaryOperation): CalculatorState {
  const { pending, current } = state
  if (pending && current) {
    return requestPending(state, operation)
  }
  if (current) {
    return {
      ...state,
      pending: { operation, firstOperand: operandValue(current) },
      current: null,
    }
  }
  return { ...state, pending: pending && { ...pending, operation } }
}

function pressSquareRoot(state: CalculatorState): CalculatorState {
  if (!state.current) {
    return state
  }
  const request: CalculationRequest = { operation: 'sqrt', a: operandValue(state.current) }
  return { ...state, inFlight: { request, trigger: 'sqrt' } }
}

/**
 * Asks for the pending operation to be calculated. The reducer only describes
 * the request; the hook sends it. `pending` and `current` stay as they are until
 * a result arrives.
 */
function requestPending(
  state: CalculatorState,
  trigger: BinaryOperation | 'equals',
): CalculatorState {
  const { pending, current } = state
  if (!pending || !current) {
    return state
  }
  const request: CalculationRequest = {
    operation: pending.operation,
    a: pending.firstOperand,
    b: operandValue(current),
  }
  return { ...state, inFlight: { request, trigger } }
}

function applyResult(state: CalculatorState, result: number): CalculatorState {
  if (!state.inFlight) {
    return state
  }
  const { trigger } = state.inFlight
  const finished: CalculatorState = { ...state, inFlight: null }

  switch (trigger) {
    case 'equals':
      return { ...finished, pending: null, current: { kind: 'result', value: result } }
    case 'sqrt':
      // The pending operation keeps waiting: 9 + √16 still has to add 9.
      return { ...finished, current: { kind: 'result', value: result } }
    default:
      // An operator caused the request, so the result is its first operand.
      return {
        ...finished,
        pending: { operation: trigger, firstOperand: result },
        current: null,
      }
  }
}

function operandValue(operand: Operand): number {
  return operand.kind === 'entry' ? Number(operand.text) : operand.value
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
