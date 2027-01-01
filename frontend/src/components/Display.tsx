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
      <p className="display-error">{errorMessage}</p>
    </div>
  )
}

function formatOperand(operand: Operand | null): string {
  if (!operand) {
    return '0'
  }
  return operand.kind === 'entry' ? operand.text : formatResult(operand.value)
}
