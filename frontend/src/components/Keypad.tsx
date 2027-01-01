import type { BinaryOperation } from '../api/calculate'
import {
  isKeyEnabled,
  type CalculatorState,
  type Digit,
  type KeyAction,
} from '../calculator/calculatorReducer'
import { operatorSymbols } from './operatorSymbols'

interface KeypadProps {
  state: CalculatorState
  onPress: (key: KeyAction) => void
}

interface KeypadKey {
  label: string
  /** Read by screen readers, which may skip or mispronounce symbols such as "±". */
  name: string
  action: KeyAction
  isWide?: boolean
}

function digitKey(digit: Digit): KeypadKey {
  return { label: digit, name: digit, action: { type: 'digit', digit } }
}

function operatorKey(operation: BinaryOperation, name: string): KeypadKey {
  return { label: operatorSymbols[operation], name, action: { type: 'operator', operation } }
}

/** In reading order, four columns per row. */
const keys: KeypadKey[] = [
  { label: 'C', name: 'Clear', action: { type: 'clear' }, isWide: true },
  { label: '⌫', name: 'Backspace', action: { type: 'backspace' }, isWide: true },

  { label: '√', name: 'Square root', action: { type: 'squareRoot' } },
  operatorKey('power', 'Power'),
  operatorKey('percentage', 'Percent of'),
  operatorKey('divide', 'Divide'),

  digitKey('7'),
  digitKey('8'),
  digitKey('9'),
  operatorKey('multiply', 'Multiply'),

  digitKey('4'),
  digitKey('5'),
  digitKey('6'),
  operatorKey('subtract', 'Subtract'),

  digitKey('1'),
  digitKey('2'),
  digitKey('3'),
  operatorKey('add', 'Add'),

  { label: '±', name: 'Change sign', action: { type: 'toggleSign' } },
  digitKey('0'),
  { label: '.', name: 'Decimal point', action: { type: 'decimalPoint' } },
  { label: '=', name: 'Equals', action: { type: 'equals' } },
]

export function Keypad({ state, onPress }: KeypadProps) {
  return (
    <div className="keypad">
      {keys.map(({ label, name, action, isWide }) => (
        // aria-disabled instead of disabled: a disabled button loses keyboard
        // focus, and every request disables all of them. The reducer ignores
        // keys that are not enabled.
        <button
          key={name}
          type="button"
          className={`key key-${action.type}${isWide ? ' key-wide' : ''}`}
          aria-label={name}
          aria-disabled={!isKeyEnabled(state, action)}
          onClick={() => onPress(action)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
