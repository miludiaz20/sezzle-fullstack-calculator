import type { BinaryOperation, CalculationOutcome, CalculationRequest } from '../api/calculate'

const MAX_ENTRY_DIGITS = 15

export const SERVER_UNAVAILABLE_MESSAGE = 'Cannot reach the server. Press the key again to retry.'

/**
 * The number on the display. An entry is kept as text because a number cannot
 * represent what the user is still typing, such as "1.", "0.0" or only "-".
 */
export type Operand =
  | { kind: 'entry'; text: string }
  | { kind: 'result'; value: number }

/** The key that caused a request. It decides what to do with the result. */
type Trigger = BinaryOperation | 'sqrt' | 'equals'

export interface CalculatorState {
  pending: {
    operation: BinaryOperation
    firstOperand: number
    /** The first operand as it was typed, so backspace can return it. "" for a result. */
    firstOperandText: string
  } | null
  /** null means that a number is expected: after an operator or a calculation error. */
  current: Operand | null
  inFlight: {
    request: CalculationRequest
    trigger: Trigger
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

export type CalculatorAction = KeyAction | CalculationOutcome

export const initialState: CalculatorState = {
  pending: null,
  current: { kind: 'entry', text: '0' },
  inFlight: null,
  errorMessage: null,
}

/** Used by the reducer and by the buttons, so both follow the same rules. */
export function isKeyEnabled(state: CalculatorState, key: KeyAction): boolean {
  if (state.inFlight) {
    // Requests must not overlap, so every key waits for the response.
    return false
  }

  const hasNumber = numberOf(state.current) !== null
  switch (key.type) {
    case 'squareRoot':
      return hasNumber
    case 'operator':
      // "−" always does something: it subtracts or starts a negative number. Without
      // a number, the other operators replace the pending one.
      return key.operation === 'subtract' || hasNumber || state.pending !== null
    case 'equals':
      return hasNumber && state.pending !== null
    case 'backspace':
      // A result was not typed, so it cannot be edited digit by digit. Without a
      // second number, there is a pending operator to remove.
      return state.current ? state.current.kind === 'entry' : state.pending !== null
    case 'digit':
    case 'decimalPoint':
    case 'toggleSign':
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
    case 'calculationRejected':
    case 'serverUnavailable':
      return applyOutcome(state, action)
    default:
      return isKeyEnabled(state, action)
        ? pressKey({ ...state, errorMessage: null }, action)
        : state
  }
}

function pressKey(state: CalculatorState, action: KeyAction): CalculatorState {
  switch (action.type) {
    case 'digit':
      return setEntryText(state, appendDigit(entryText(state.current), action.digit))
    case 'decimalPoint':
      return setEntryText(state, appendDecimalPoint(entryText(state.current)))
    case 'toggleSign':
      return pressToggleSign(state)
    case 'operator':
      return pressOperator(state, action.operation)
    case 'squareRoot':
      return pressSquareRoot(state)
    case 'equals':
      return requestPending(state, 'equals')
    case 'backspace':
      return pressBackspace(state)
    case 'clear':
      return initialState
  }
}

function pressBackspace(state: CalculatorState): CalculatorState {
  const { pending, current } = state
  if (pending && !current) {
    const { firstOperand, firstOperandText } = pending
    return {
      ...state,
      pending: null,
      current: firstOperandText
        ? { kind: 'entry', text: firstOperandText }
        : { kind: 'result', value: firstOperand },
    }
  }
  return setEntryText(state, entryText(current).slice(0, -1))
}

function pressToggleSign(state: CalculatorState): CalculatorState {
  const { current } = state
  if (current?.kind === 'result' && current.value !== 0) {
    return { ...state, current: { kind: 'result', value: -current.value } }
  }
  const text = entryText(current)
  if (text === '' || text === '0') {
    // There is no number to change yet, so the user is typing the sign first.
    return setEntryText(state, '-')
  }
  // For an entry of only "-", this leaves "", which setEntryText handles.
  return setEntryText(state, text.startsWith('-') ? text.slice(1) : `-${text}`)
}

function pressOperator(state: CalculatorState, operation: BinaryOperation): CalculatorState {
  const { pending, current } = state
  const number = numberOf(current)
  // Typed or initial, but not a result, and with nothing pending.
  const isPlainZero = !pending && entryText(current) === '0'

  if (operation === 'subtract' && (number === null || isPlainZero)) {
    // A number is expected, so "−" is its sign and not an operator.
    return setEntryText(state, '-')
  }
  if (number === null) {
    // Setting `current` to null also discards a sign without digits.
    return { ...state, pending: pending && { ...pending, operation }, current: null }
  }
  if (pending) {
    return requestPending(state, operation)
  }
  return {
    ...state,
    pending: { operation, firstOperand: number, firstOperandText: entryText(current) },
    current: null,
  }
}

function pressSquareRoot(state: CalculatorState): CalculatorState {
  const number = numberOf(state.current)
  if (number === null) {
    return state
  }
  const request: CalculationRequest = { operation: 'sqrt', a: number }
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
  const { pending } = state
  const number = numberOf(state.current)
  if (!pending || number === null) {
    return state
  }
  const request: CalculationRequest = {
    operation: pending.operation,
    a: pending.firstOperand,
    b: number,
  }
  return { ...state, inFlight: { request, trigger } }
}

function applyOutcome(state: CalculatorState, outcome: CalculationOutcome): CalculatorState {
  if (!state.inFlight) {
    return state
  }
  switch (outcome.type) {
    case 'calculationSucceeded':
      return applyResult(state, state.inFlight.trigger, outcome.result)
    case 'calculationRejected':
      return { ...initialState, current: null, errorMessage: outcome.message }
    case 'serverUnavailable':
      // `pending` and `current` have not changed since the key was pressed, so
      // pressing it again builds the same request.
      return { ...state, inFlight: null, errorMessage: SERVER_UNAVAILABLE_MESSAGE }
  }
}

function applyResult(state: CalculatorState, trigger: Trigger, result: number): CalculatorState {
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
        pending: { operation: trigger, firstOperand: result, firstOperandText: '' },
        current: null,
      }
  }
}

/** Returns null when there is no number on the display, or only its sign. */
function numberOf(current: Operand | null): number | null {
  if (!current || (current.kind === 'entry' && current.text === '-')) {
    return null
  }
  return current.kind === 'entry' ? Number(current.text) : current.value
}

/** Returns "" when there is no entry, so typing after a result starts a new number. */
function entryText(current: Operand | null): string {
  return current?.kind === 'entry' ? current.text : ''
}

function setEntryText(state: CalculatorState, text: string): CalculatorState {
  if (text === '') {
    // Backspace or ± removed everything. Without a pending operation this is the
    // start again, where the display holds a real 0.
    return { ...state, current: state.pending ? null : initialState.current }
  }
  return { ...state, current: { kind: 'entry', text } }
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
  if (text === '' || text === '-') {
    return `${text}0.`
  }
  return text.includes('.') ? text : `${text}.`
}
