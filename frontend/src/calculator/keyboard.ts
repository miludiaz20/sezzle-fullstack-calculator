import type { Digit, KeyAction } from './calculatorReducer'

const actions: Record<string, KeyAction> = {
  '.': { type: 'decimalPoint' },
  ',': { type: 'decimalPoint' },
  '+': { type: 'operator', operation: 'add' },
  '-': { type: 'operator', operation: 'subtract' },
  '*': { type: 'operator', operation: 'multiply' },
  '/': { type: 'operator', operation: 'divide' },
  '^': { type: 'operator', operation: 'power' },
  Enter: { type: 'equals' },
  '=': { type: 'equals' },
  Escape: { type: 'clear' },
  Backspace: { type: 'backspace' },
}

/**
 * Translates a key of the physical keyboard (KeyboardEvent.key) into the action of
 * its keypad button, or returns null if the calculator does not use that key.
 */
export function toKeyAction(key: string): KeyAction | null {
  if (isDigit(key)) {
    return { type: 'digit', digit: key }
  }
  return actions[key] ?? null
}

/**
 * Whether holding the key down presses it repeatedly. Only useful for typing and
 * deleting: a held "-" would subtract and then start a negative number.
 */
export function repeatsWhenHeld(action: KeyAction): boolean {
  return action.type === 'digit' || action.type === 'backspace'
}

function isDigit(key: string): key is Digit {
  return /^[0-9]$/.test(key)
}
