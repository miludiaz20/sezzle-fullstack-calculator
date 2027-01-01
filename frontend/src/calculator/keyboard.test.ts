import { describe, expect, it } from 'vitest'
import { toKeyAction } from './keyboard'

describe('toKeyAction', () => {
  it.each([...'0123456789'])('maps %s to its digit', (digit) => {
    expect(toKeyAction(digit)).toEqual({ type: 'digit', digit })
  })

  it.each([
    { key: '.', action: { type: 'decimalPoint' } },
    { key: ',', action: { type: 'decimalPoint' } },
    { key: '+', action: { type: 'operator', operation: 'add' } },
    { key: '-', action: { type: 'operator', operation: 'subtract' } },
    { key: '*', action: { type: 'operator', operation: 'multiply' } },
    { key: '/', action: { type: 'operator', operation: 'divide' } },
    { key: '^', action: { type: 'operator', operation: 'power' } },
    { key: 'Enter', action: { type: 'equals' } },
    { key: '=', action: { type: 'equals' } },
    { key: 'Escape', action: { type: 'clear' } },
    { key: 'Backspace', action: { type: 'backspace' } },
  ])('maps $key', ({ key, action }) => {
    expect(toKeyAction(key)).toEqual(action)
  })

  it.each([' ', 'Tab', 'a', 'F5', 'Dead', 'ArrowLeft'])('does not use "%s"', (key) => {
    expect(toKeyAction(key)).toBeNull()
  })
})
