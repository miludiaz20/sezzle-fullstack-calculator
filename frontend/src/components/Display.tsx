import type { CalculatorState, Operand } from '../calculator/calculatorReducer'
import { formatResult } from '../lib/formatResult'
import { operatorSymbols } from './operatorSymbols'

interface DisplayProps {
  state: CalculatorState
}

export function Display({ state }: DisplayProps) {
  const { pending, current, errorMessage } = state
  return (
    <div className="display" role="group" aria-label="Display">
      <p className="display-pending">
        {pending && `${formatResult(pending.firstOperand)} ${operatorSymbols[pending.operation]}`}
      </p>
      <p className="display-current">{formatOperand(current)}</p>
      {/* Always rendered, because screen readers only announce changes inside an
          alert that is already on the page. */}
      <p className="display-error" role="alert">
        {errorMessage}
      </p>
    </div>
  )
}

function formatOperand(operand: Operand | null): string {
  if (!operand) {
    return '0'
  }
  return operand.kind === 'entry' ? operand.text : formatResult(operand.value)
}
