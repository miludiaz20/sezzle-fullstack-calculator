import { describe, expect, it } from 'vitest'
import type { CalculationOutcome, CalculationRequest } from '../api/calculate'
import {
  calculatorReducer,
  initialState,
  isKeyEnabled,
  SERVER_UNAVAILABLE_MESSAGE,
  type CalculatorState,
  type Digit,
  type KeyAction,
} from './calculatorReducer'

const namedKeys: Record<string, KeyAction> = {
  '.': { type: 'decimalPoint' },
  '±': { type: 'toggleSign' },
  '+': { type: 'operator', operation: 'add' },
  '−': { type: 'operator', operation: 'subtract' },
  '×': { type: 'operator', operation: 'multiply' },
  '÷': { type: 'operator', operation: 'divide' },
  'xʸ': { type: 'operator', operation: 'power' },
  '%of': { type: 'operator', operation: 'percentage' },
  '√': { type: 'squareRoot' },
  '=': { type: 'equals' },
  '⌫': { type: 'backspace' },
  C: { type: 'clear' },
}

function toKeyAction(key: string): KeyAction {
  if (/^\d$/.test(key)) {
    return { type: 'digit', digit: key as Digit }
  }
  const action = namedKeys[key]
  if (!action) {
    throw new Error(`Unknown key in test: ${key}`)
  }
  return action
}

/** Presses keys separated by spaces, as SPEC.md writes them: "1 . 5". */
function press(keys: string, state: CalculatorState = initialState): CalculatorState {
  return toKeyActions(keys).reduce(calculatorReducer, state)
}

function toKeyActions(keys: string): KeyAction[] {
  // "% of" is one key whose name contains a space.
  return keys.replaceAll('% of', '%of').split(' ').map(toKeyAction)
}

/**
 * Presses the keys and answers each request with the next scripted result. The
 * results are scripted because the frontend never calculates.
 */
function run(keys: string, results: number[]) {
  const requests: CalculationRequest[] = []
  let state = initialState
  for (const key of toKeyActions(keys)) {
    state = calculatorReducer(state, key)
    if (state.inFlight) {
      const result = results[requests.length]
      if (result === undefined) {
        throw new Error(`No scripted result for request ${requests.length + 1}`)
      }
      requests.push(state.inFlight.request)
      state = calculatorReducer(state, { type: 'calculationSucceeded', result })
    }
  }
  return { state, requests }
}

const afterResult: CalculatorState = { ...initialState, current: { kind: 'result', value: 5 } }

/** After an operator or a calculation error, a number is expected. */
const numberExpected: CalculatorState = { ...initialState, current: null }

const withPending: CalculatorState = {
  ...numberExpected,
  pending: { operation: 'add', firstOperand: 2, firstOperandText: '2' },
}

describe('number entry', () => {
  it('starts with a real 0', () => {
    expect(initialState.current).toEqual({ kind: 'entry', text: '0' })
  })

  it.each([
    { name: 'several digits', keys: '1 2 3', text: '123' },
    { name: 'a second decimal point is ignored', keys: '1 . 5 . 2', text: '1.52' },
    { name: 'a decimal point first', keys: '. 5', text: '0.5' },
    { name: 'a trailing decimal point', keys: '1 .', text: '1.' },
    { name: 'zeros after the decimal point', keys: '0 . 0 0 5', text: '0.005' },
    { name: 'leading zeros are dropped', keys: '0 0 5', text: '5' },
    { name: 'a single zero', keys: '0 0', text: '0' },
    { name: '15 digits at most', keys: '1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6', text: '123456789012345' },
    {
      name: 'the sign and decimal point do not count as digits',
      keys: '1 2 3 4 5 6 7 8 9 0 ± . 1 2 3 4 5 6',
      text: '-1234567890.12345',
    },
    { name: '± makes the entry negative', keys: '5 ±', text: '-5' },
    { name: '± twice restores the entry', keys: '5 ± ±', text: '5' },
    { name: 'digits continue after ±', keys: '5 ± 3', text: '-53' },
    { name: '± on the initial 0 starts a negative entry', keys: '±', text: '-' },
    { name: '± on a typed 0 starts a negative entry', keys: '0 ± 5', text: '-5' },
    { name: '± on 0.0 changes the sign, as in any other number', keys: '0 . 0 ±', text: '-0.0' },
    // SPEC.md section 6
    { name: '± twice goes back to 0', keys: '± ± 5', text: '5' },
    { name: '− on a typed 0 starts a negative entry', keys: '0 − 5', text: '-5' },
    { name: 'backspace removes the last digit', keys: '1 2 ⌫', text: '1' },
    { name: 'backspace removes the decimal point', keys: '1 . ⌫ 2', text: '12' },
    { name: 'backspace on the last digit goes back to 0', keys: '5 ⌫', text: '0' },
    { name: 'backspace has no effect on the initial 0', keys: '⌫', text: '0' },
    { name: 'backspace keeps the sign of a negative entry', keys: '5 ± ⌫', text: '-' },
  ])('$name: $keys', ({ keys, text }) => {
    expect(press(keys).current).toEqual({ kind: 'entry', text })
  })
})

describe('editing after a result', () => {
  it('starts a new number with a digit', () => {
    expect(press('7', afterResult).current).toEqual({ kind: 'entry', text: '7' })
  })

  it('starts a new number with a decimal point', () => {
    expect(press('. 7', afterResult).current).toEqual({ kind: 'entry', text: '0.7' })
  })

  it('changes the sign of the result', () => {
    expect(press('±', afterResult).current).toEqual({ kind: 'result', value: -5 })
  })

  it('starts a negative entry with ± when the result is 0', () => {
    const zeroResult: CalculatorState = { ...initialState, current: { kind: 'result', value: 0 } }
    expect(press('± 5', zeroResult).current).toEqual({ kind: 'entry', text: '-5' })
  })

  it('ignores backspace', () => {
    expect(press('⌫', afterResult)).toBe(afterResult)
  })
})

describe('pending operation', () => {
  it('is kept while the second number is edited', () => {
    const state = press('1 2 ± ⌫', withPending)
    expect(state).toEqual({ ...withPending, current: { kind: 'entry', text: '-1' } })
  })

  it('expects a number again when the last digit is deleted', () => {
    expect(press('3 ⌫', withPending)).toEqual(withPending)
  })

  it('is removed by C, with everything else', () => {
    expect(press('3 C', withPending)).toEqual(initialState)
  })
})

describe('backspace on a pending operator', () => {
  // The first rows are in SPEC.md section 6.
  it.each([
    { keys: '5 + 3 ⌫ ⌫', text: '5' },
    { keys: '9 × ⌫ ⌫', text: '0' },
    { keys: '1 2 + ⌫ ⌫', text: '1' },
    { keys: '5 + ⌫ 7', text: '57' },
    { keys: '1 . 5 0 × ⌫', text: '1.50' },
    { keys: '× ⌫ − 5', text: '-5' },
    { keys: '5 × − ⌫ ⌫', text: '5' },
    { keys: '− 5 × ⌫', text: '-5' },
    { keys: '1 . 5 0 × ÷ ⌫', text: '1.50' },
  ])('returns a typed operand as it was typed: $keys', ({ keys, text }) => {
    expect(press(keys)).toEqual({ ...initialState, current: { kind: 'entry', text } })
  })

  it('goes back to the initial state when the operand was the initial 0', () => {
    expect(press('× ⌫')).toEqual(initialState)
  })

  it('removes the sign before the operator', () => {
    expect(press('5 × − ⌫')).toEqual(press('5 ×'))
  })

  // SPEC.md section 6, 2 + 3 × ⌫
  it.each([
    { name: 'an intermediate result', keys: '2 + 3 × ⌫' },
    { name: 'a final result', keys: '2 + 3 = × ⌫' },
    { name: 'a result of √', keys: '2 5 √ × ⌫' },
  ])('returns $name as a result that cannot be edited', ({ keys }) => {
    const { state } = run(keys, [5])
    expect(state).toEqual(afterResult)
    expect(press('⌫', state)).toBe(state)
  })
})

describe('isKeyEnabled', () => {
  it.each([
    { name: 'the initial 0', state: initialState, toggleSign: true, backspace: true },
    { name: 'a number expected', state: withPending, toggleSign: true, backspace: true },
    { name: 'only a sign', state: press('−', withPending), toggleSign: true, backspace: true },
    { name: 'an entry', state: press('5'), toggleSign: true, backspace: true },
    { name: 'a result', state: afterResult, toggleSign: true, backspace: false },
    { name: 'an error', state: numberExpected, toggleSign: true, backspace: false },
    {
      name: 'a result as second number',
      state: { ...withPending, current: afterResult.current },
      toggleSign: true,
      backspace: false,
    },
  ])('with $name', ({ state, toggleSign, backspace }) => {
    expect(isKeyEnabled(state, { type: 'toggleSign' })).toBe(toggleSign)
    expect(isKeyEnabled(state, { type: 'backspace' })).toBe(backspace)
    expect(isKeyEnabled(state, { type: 'digit', digit: '1' })).toBe(true)
    expect(isKeyEnabled(state, { type: 'decimalPoint' })).toBe(true)
    expect(isKeyEnabled(state, { type: 'clear' })).toBe(true)
  })
})

describe('2 + 3 × 4 =, step by step', () => {
  it('sends one request at × and one at =', () => {
    let state = press('2')
    expect(state).toEqual({ ...initialState, current: { kind: 'entry', text: '2' } })

    state = press('+', state)
    expect(state).toEqual(withPending)

    state = press('3', state)
    const beforeFirstRequest = state
    expect(state.current).toEqual({ kind: 'entry', text: '3' })
    expect(state.inFlight).toBeNull()

    state = press('×', state)
    expect(state).toEqual({
      ...beforeFirstRequest,
      inFlight: { request: { operation: 'add', a: 2, b: 3 }, trigger: 'multiply' },
    })

    state = calculatorReducer(state, { type: 'calculationSucceeded', result: 5 })
    expect(state).toEqual({
      ...numberExpected,
      pending: { operation: 'multiply', firstOperand: 5, firstOperandText: '' },
    })

    state = press('4', state)
    const beforeSecondRequest = state
    expect(state.current).toEqual({ kind: 'entry', text: '4' })
    expect(state.inFlight).toBeNull()

    state = press('=', state)
    expect(state).toEqual({
      ...beforeSecondRequest,
      inFlight: { request: { operation: 'multiply', a: 5, b: 4 }, trigger: 'equals' },
    })

    state = calculatorReducer(state, { type: 'calculationSucceeded', result: 20 })
    expect(state).toEqual({ ...initialState, current: { kind: 'result', value: 20 } })
  })
})

describe('key sequences', () => {
  const sequences: {
    keys: string
    exchanges: { request: CalculationRequest; result: number }[]
    current: CalculatorState['current']
  }[] = [
    // SPEC.md section 6
    {
      keys: '2 + 3 × 4 =',
      exchanges: [
        { request: { operation: 'add', a: 2, b: 3 }, result: 5 },
        { request: { operation: 'multiply', a: 5, b: 4 }, result: 20 },
      ],
      current: { kind: 'result', value: 20 },
    },
    {
      keys: '5 + × 3 =',
      exchanges: [{ request: { operation: 'multiply', a: 5, b: 3 }, result: 15 }],
      current: { kind: 'result', value: 15 },
    },
    {
      keys: '9 + 1 6 √ =',
      exchanges: [
        { request: { operation: 'sqrt', a: 16 }, result: 4 },
        { request: { operation: 'add', a: 9, b: 4 }, result: 13 },
      ],
      current: { kind: 'result', value: 13 },
    },
    {
      keys: '1 5 % of 2 0 0 =',
      exchanges: [{ request: { operation: 'percentage', a: 15, b: 200 }, result: 30 }],
      current: { kind: 'result', value: 30 },
    },
    {
      keys: '5 ± × 2 =',
      exchanges: [{ request: { operation: 'multiply', a: -5, b: 2 }, result: -10 }],
      current: { kind: 'result', value: -10 },
    },
    {
      keys: '2 + 3 = × 4 =',
      exchanges: [
        { request: { operation: 'add', a: 2, b: 3 }, result: 5 },
        { request: { operation: 'multiply', a: 5, b: 4 }, result: 20 },
      ],
      current: { kind: 'result', value: 20 },
    },
    {
      keys: '2 + 3 = 7',
      exchanges: [{ request: { operation: 'add', a: 2, b: 3 }, result: 5 }],
      current: { kind: 'entry', text: '7' },
    },
    {
      keys: '2 + 3 = =',
      exchanges: [{ request: { operation: 'add', a: 2, b: 3 }, result: 5 }],
      current: { kind: 'result', value: 5 },
    },
    {
      // The second request proves that the unrounded result is used.
      keys: '1 ÷ 3 × 3 =',
      exchanges: [
        { request: { operation: 'divide', a: 1, b: 3 }, result: 0.3333333333333333 },
        { request: { operation: 'multiply', a: 0.3333333333333333, b: 3 }, result: 1 },
      ],
      current: { kind: 'result', value: 1 },
    },
    {
      keys: '5 × ⌫ − 3 =',
      exchanges: [{ request: { operation: 'subtract', a: 5, b: 3 }, result: 2 }],
      current: { kind: 'result', value: 2 },
    },
    {
      keys: '5 × − ⌫ ⌫ − 3 =',
      exchanges: [{ request: { operation: 'subtract', a: 5, b: 3 }, result: 2 }],
      current: { kind: 'result', value: 2 },
    },
    {
      keys: '2 + 3 × ⌫ × 4 =',
      exchanges: [
        { request: { operation: 'add', a: 2, b: 3 }, result: 5 },
        { request: { operation: 'multiply', a: 5, b: 4 }, result: 20 },
      ],
      current: { kind: 'result', value: 20 },
    },
    {
      // The second request proves that the returned number is not rounded.
      keys: '1 ÷ 3 × ⌫ × 3 =',
      exchanges: [
        { request: { operation: 'divide', a: 1, b: 3 }, result: 0.3333333333333333 },
        { request: { operation: 'multiply', a: 0.3333333333333333, b: 3 }, result: 1 },
      ],
      current: { kind: 'result', value: 1 },
    },
    {
      keys: '− 5 + 8 =',
      exchanges: [{ request: { operation: 'add', a: -5, b: 8 }, result: 3 }],
      current: { kind: 'result', value: 3 },
    },
    {
      keys: '× 5 =',
      exchanges: [{ request: { operation: 'multiply', a: 0, b: 5 }, result: 0 }],
      current: { kind: 'result', value: 0 },
    },
    {
      keys: '5 × − 3 =',
      exchanges: [{ request: { operation: 'multiply', a: 5, b: -3 }, result: -15 }],
      current: { kind: 'result', value: -15 },
    },
    {
      keys: '5 × 3 ± =',
      exchanges: [{ request: { operation: 'multiply', a: 5, b: -3 }, result: -15 }],
      current: { kind: 'result', value: -15 },
    },
    {
      keys: '5 − − 3 =',
      exchanges: [{ request: { operation: 'subtract', a: 5, b: -3 }, result: 8 }],
      current: { kind: 'result', value: 8 },
    },
    {
      keys: '5 + − 3 =',
      exchanges: [{ request: { operation: 'add', a: 5, b: -3 }, result: 2 }],
      current: { kind: 'result', value: 2 },
    },
    {
      keys: '2 + 3 = − 1 =',
      exchanges: [
        { request: { operation: 'add', a: 2, b: 3 }, result: 5 },
        { request: { operation: 'subtract', a: 5, b: 1 }, result: 4 },
      ],
      current: { kind: 'result', value: 4 },
    },
    {
      keys: '5 × − + 3 =',
      exchanges: [{ request: { operation: 'add', a: 5, b: 3 }, result: 8 }],
      current: { kind: 'result', value: 8 },
    },
    {
      // With a pending operation, the 0 is an operand and − subtracts from it.
      keys: '5 × 0 − 3 =',
      exchanges: [
        { request: { operation: 'multiply', a: 5, b: 0 }, result: 0 },
        { request: { operation: 'subtract', a: 0, b: 3 }, result: -3 },
      ],
      current: { kind: 'result', value: -3 },
    },
    {
      // A result of 0 is a number the user can continue from.
      keys: '5 − 5 = − 3 =',
      exchanges: [
        { request: { operation: 'subtract', a: 5, b: 5 }, result: 0 },
        { request: { operation: 'subtract', a: 0, b: 3 }, result: -3 },
      ],
      current: { kind: 'result', value: -3 },
    },
    {
      keys: '± 5 × 2 =',
      exchanges: [{ request: { operation: 'multiply', a: -5, b: 2 }, result: -10 }],
      current: { kind: 'result', value: -10 },
    },
    {
      keys: '5 × ± 3 =',
      exchanges: [{ request: { operation: 'multiply', a: 5, b: -3 }, result: -15 }],
      current: { kind: 'result', value: -15 },
    },
    {
      keys: '5 × ± ± 3 =',
      exchanges: [{ request: { operation: 'multiply', a: 5, b: 3 }, result: 15 }],
      current: { kind: 'result', value: 15 },
    },

    {
      keys: '9 − 2 xʸ 2 =',
      exchanges: [
        { request: { operation: 'subtract', a: 9, b: 2 }, result: 7 },
        { request: { operation: 'power', a: 7, b: 2 }, result: 49 },
      ],
      current: { kind: 'result', value: 49 },
    },
    {
      keys: '1 6 √ √',
      exchanges: [
        { request: { operation: 'sqrt', a: 16 }, result: 4 },
        { request: { operation: 'sqrt', a: 4 }, result: 2 },
      ],
      current: { kind: 'result', value: 2 },
    },
    {
      // A digit after √ replaces the second number and keeps the first.
      keys: '9 + 1 6 √ 7 =',
      exchanges: [
        { request: { operation: 'sqrt', a: 16 }, result: 4 },
        { request: { operation: 'add', a: 9, b: 7 }, result: 16 },
      ],
      current: { kind: 'result', value: 16 },
    },
  ]

  it.each(sequences)('$keys', ({ keys, exchanges, current }) => {
    const { state, requests } = run(
      keys,
      exchanges.map((exchange) => exchange.result),
    )
    expect(requests).toEqual(exchanges.map((exchange) => exchange.request))
    expect(state).toEqual({ ...initialState, current })
  })
})

describe('while the entry is only the sign', () => {
  const onlySign = press('5 × −')

  it('keeps the operation and shows the sign', () => {
    expect(onlySign).toEqual({
      ...initialState,
      pending: { operation: 'multiply', firstOperand: 5, firstOperandText: '5' },
      current: { kind: 'entry', text: '-' },
    })
  })

  // SPEC.md section 6, 5 × − =
  it.each(['=', '√'])('disables %s and sends no request', (key) => {
    expect(isKeyEnabled(onlySign, toKeyAction(key))).toBe(false)
    expect(press(key, onlySign)).toBe(onlySign)
  })

  it('ignores a second −', () => {
    expect(press('−', onlySign)).toEqual(onlySign)
  })

  it('continues with a digit', () => {
    expect(press('3', onlySign).current).toEqual({ kind: 'entry', text: '-3' })
  })

  it('continues with a decimal point', () => {
    expect(press('. 5', onlySign).current).toEqual({ kind: 'entry', text: '-0.5' })
  })

  it.each(['⌫', '±'])('is removed by %s', (key) => {
    expect(press(key, onlySign)).toEqual(press('5 ×'))
  })

  it('is the same after ± as after −', () => {
    expect(press('5 × ±')).toEqual(onlySign)
    expect(press('−')).toEqual(press('±'))
  })

  it('is discarded when another operator replaces the pending one', () => {
    expect(press('÷', onlySign)).toEqual(press('5 ÷'))
  })
})

describe('while a request is in progress', () => {
  const waiting = press('2 + 3 =')

  it.each(['5', '.', '±', '+', '−', '√', '=', '⌫', 'C'])('ignores %s', (key) => {
    expect(isKeyEnabled(waiting, toKeyAction(key))).toBe(false)
    expect(press(key, waiting)).toBe(waiting)
  })
})

describe('keys that need operands', () => {
  it.each([
    { name: 'the initial 0', state: initialState, operator: true, squareRoot: true, equals: false },
    { name: 'an error', state: numberExpected, operator: false, squareRoot: false, equals: false },
    { name: 'one number', state: press('5'), operator: true, squareRoot: true, equals: false },
    { name: 'only an operator', state: withPending, operator: true, squareRoot: false, equals: false },
    { name: 'both numbers', state: press('3', withPending), operator: true, squareRoot: true, equals: true },
    { name: 'a result', state: afterResult, operator: true, squareRoot: true, equals: false },
  ])('with $name', ({ state, operator, squareRoot, equals }) => {
    expect(isKeyEnabled(state, { type: 'operator', operation: 'add' })).toBe(operator)
    // − is always useful: it subtracts from a number or starts a negative one.
    expect(isKeyEnabled(state, { type: 'operator', operation: 'subtract' })).toBe(true)
    expect(isKeyEnabled(state, { type: 'squareRoot' })).toBe(squareRoot)
    expect(isKeyEnabled(state, { type: 'equals' })).toBe(equals)
  })
})

it.each<CalculationOutcome>([
  { type: 'calculationSucceeded', result: 9 },
  { type: 'calculationRejected', message: 'Cannot divide by zero.' },
  { type: 'serverUnavailable' },
])('ignores $type when nothing is waiting for a response', (response) => {
  expect(calculatorReducer(afterResult, response)).toBe(afterResult)
})

describe('calculation errors', () => {
  const message = 'Cannot divide by zero.'
  const rejected = calculatorReducer(press('8 ÷ 0 ='), { type: 'calculationRejected', message })

  it('shows the message and discards the operation', () => {
    expect(rejected).toEqual({ ...numberExpected, errorMessage: message })
  })

  // SPEC.md section 6
  it('starts a new entry with 8 ÷ 0 =, then 5', () => {
    expect(press('5', rejected)).toEqual({ ...initialState, current: { kind: 'entry', text: '5' } })
  })

  // SPEC.md section 6
  it.each(['− 5', '± 5'])('starts a new negative entry with 8 ÷ 0 =, then %s', (keys) => {
    expect(press(keys, rejected)).toEqual({
      ...initialState,
      current: { kind: 'entry', text: '-5' },
    })
  })

  it('keeps the other operators disabled while the new entry is only the sign', () => {
    const onlySign = press('−', rejected)
    expect(onlySign).toEqual({ ...initialState, current: { kind: 'entry', text: '-' } })
    expect(press('×', onlySign)).toBe(onlySign)
  })

  it('goes back to the initial 0 when that sign is deleted', () => {
    expect(press('− ⌫', rejected)).toEqual(initialState)
  })

  it('starts a new entry with a decimal point', () => {
    expect(press('.', rejected)).toEqual({ ...initialState, current: { kind: 'entry', text: '0.' } })
  })

  it('is cleared by C', () => {
    expect(press('C', rejected)).toEqual(initialState)
  })

  it.each(['+', '√', '=', '⌫'])('keeps the message when %s is pressed', (key) => {
    expect(press(key, rejected)).toBe(rejected)
  })

  // SPEC.md section 6
  it('sends the negative number in − 9 √, so the API can reject it', () => {
    const state = press('− 9 √')
    expect(state.inFlight?.request).toEqual({ operation: 'sqrt', a: -9 })
    expect(calculatorReducer(state, { type: 'calculationRejected', message })).toEqual({
      ...numberExpected,
      errorMessage: message,
    })
  })

  it('discards the pending operation when √ fails', () => {
    const state = calculatorReducer(press('9 + 4 ± √'), { type: 'calculationRejected', message })
    expect(state).toEqual({ ...numberExpected, errorMessage: message })
  })

  it('discards the operation when a chained operator fails', () => {
    const state = calculatorReducer(press('8 ÷ 0 +'), { type: 'calculationRejected', message })
    expect(state).toEqual({ ...numberExpected, errorMessage: message })
  })
})

describe('server unavailable', () => {
  function failAfter(keys: string): CalculatorState {
    return calculatorReducer(press(keys), { type: 'serverUnavailable' })
  }

  it.each([
    { entered: '2 + 3', key: '=' },
    { entered: '2 + 3', key: '×' },
    { entered: '9 + 1 6', key: '√' },
    { entered: '5 × − 3', key: '=' },
    { entered: '5 × − 3', key: '−' },
    { entered: '5 × ⌫ − 3', key: '=' },
  ])('keeps $entered and sends the same request when $key is pressed again', ({ entered, key }) => {
    const firstAttempt = press(`${entered} ${key}`)
    const failed = calculatorReducer(firstAttempt, { type: 'serverUnavailable' })
    expect(firstAttempt.inFlight).not.toBeNull()
    expect(failed).toEqual({ ...press(entered), errorMessage: SERVER_UNAVAILABLE_MESSAGE })

    // Equal states also mean that the retry clears the message.
    expect(press(key, failed)).toEqual(firstAttempt)
  })

  it('finishes the operation when the retry succeeds', () => {
    const retried = press('=', failAfter('2 + 3 ='))
    expect(calculatorReducer(retried, { type: 'calculationSucceeded', result: 5 })).toEqual({
      ...initialState,
      current: { kind: 'result', value: 5 },
    })
  })

  it('can fail more than once', () => {
    const failed = failAfter('2 + 3 =')
    expect(calculatorReducer(press('=', failed), { type: 'serverUnavailable' })).toEqual(failed)
  })

  it('continues editing the kept number', () => {
    expect(press('4', failAfter('2 + 3 ='))).toEqual(press('2 + 3 4'))
  })

  it('can be abandoned with C', () => {
    expect(press('C', failAfter('2 + 3 ='))).toEqual(initialState)
  })
})
