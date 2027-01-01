import { useCalculator } from '../calculator/useCalculator'
import { Display } from './Display'
import { Keypad } from './Keypad'

export function Calculator() {
  const { state, pressKey } = useCalculator()
  return (
    <div className="calculator">
      <Display state={state} />
      <Keypad state={state} onPress={pressKey} />
    </div>
  )
}
