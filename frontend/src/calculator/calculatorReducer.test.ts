import { describe, expect, it } from 'vitest'
import {
  calculatorReducer,
  initialState,
  isKeyEnabled,
  type CalculatorState,
  type Digit,
  type KeyAction,
} from './calculatorReducer'

const namedKeys: Record<string, KeyAction> = {
  '.': { type: 'decimalPoint' },
  '±': { type: 'toggleSign' },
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
  return keys.split(' ').map(toKeyAction).reduce(calculatorReducer, state)
}

const afterResult: CalculatorState = { ...initialState, current: { kind: 'result', value: 5 } }

const withPending: CalculatorState = {
  ...initialState,
  pending: { operation: 'add', firstOperand: 2 },
}

describe('number entry', () => {
  it('starts with no number entered', () => {
    expect(initialState.current).toBeNull()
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
    { name: 'a negative zero takes the next digit', keys: '0 ± 5', text: '-5' },
    { name: 'backspace removes the last digit', keys: '1 2 ⌫', text: '1' },
    { name: 'backspace removes the decimal point', keys: '1 . ⌫ 2', text: '12' },
  ])('$name: $keys', ({ keys, text }) => {
    expect(press(keys).current).toEqual({ kind: 'entry', text })
  })

  it.each(['5 ⌫', '5 ± ⌫', '⌫', '±'])('has no number after: %s', (keys) => {
    expect(press(keys).current).toBeNull()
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

  it('ignores backspace', () => {
    expect(press('⌫', afterResult)).toBe(afterResult)
  })
})

describe('pending operation', () => {
  it('is kept while the second number is edited', () => {
    const state = press('1 2 ± ⌫', withPending)
    expect(state).toEqual({ ...withPending, current: { kind: 'entry', text: '-1' } })
  })

  it('is removed by C, with everything else', () => {
    expect(press('3 C', withPending)).toEqual(initialState)
  })
})

describe('isKeyEnabled', () => {
  it.each([
    { name: 'no number', state: initialState, toggleSign: false, backspace: false },
    { name: 'an entry', state: press('5'), toggleSign: true, backspace: true },
    { name: 'a result', state: afterResult, toggleSign: true, backspace: false },
  ])('with $name', ({ state, toggleSign, backspace }) => {
    expect(isKeyEnabled(state, { type: 'toggleSign' })).toBe(toggleSign)
    expect(isKeyEnabled(state, { type: 'backspace' })).toBe(backspace)
    expect(isKeyEnabled(state, { type: 'digit', digit: '1' })).toBe(true)
    expect(isKeyEnabled(state, { type: 'decimalPoint' })).toBe(true)
    expect(isKeyEnabled(state, { type: 'clear' })).toBe(true)
  })
})
