import type { CSSProperties } from 'react'
import type { CalculatorState, Operand } from '../calculator/calculatorReducer'
import { formatResult } from '../lib/formatResult'
import { operatorSymbols } from './operatorSymbols'

interface DisplayProps {
  state: CalculatorState
}

export function Display({ state }: DisplayProps) {
  const { pending, current, errorMessage } = state
  const pendingText = pending
    ? `${formatFirstOperand(pending.firstOperand)} ${operatorSymbols[pending.operation]}`
    : ''
  const currentText = formatOperand(current)
  return (
    <div className="display" role="group" aria-label="Display">
      <p className="display-pending" style={lengthOf(pendingText)}>
        {pendingText}
      </p>
      <p className="display-current" style={lengthOf(currentText)}>
        {currentText}
      </p>
      {/* Always rendered, because screen readers only announce changes inside an
          alert that is already on the page. */}
      <p className="display-error" role="alert">
        {errorMessage}
      </p>
    </div>
  )
}

/** Lets the CSS shrink the font of long numbers, because CSS cannot count characters. */
function lengthOf(text: string): CSSProperties {
  // React's types do not include custom CSS properties.
  return { '--length': Math.max(text.length, 1) } as CSSProperties
}

/** Parentheses keep the sign apart from the operator: "(-5) −" and not "-5 −". */
function formatFirstOperand(value: number): string {
  const text = formatResult(value)
  return text.startsWith('-') ? `(${text})` : text
}

function formatOperand(operand: Operand | null): string {
  if (!operand) {
    return '0'
  }
  return operand.kind === 'entry' ? operand.text : formatResult(operand.value)
}
