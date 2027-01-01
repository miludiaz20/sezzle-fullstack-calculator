import type { CalculatorState } from '../calculator/calculatorReducer'
import { formatResult } from '../lib/formatResult'
import { operatorSymbols } from './operatorSymbols'

interface ResultAnnouncementProps {
  state: CalculatorState
}

/**
 * Tells screen readers about results. It is separate from the display because
 * announcing the display would read out every digit as it is typed.
 */
export function ResultAnnouncement({ state }: ResultAnnouncementProps) {
  return (
    <p className="visually-hidden" role="status">
      {announcementFor(state)}
    </p>
  )
}

function announcementFor({ pending, current, inFlight, errorMessage }: CalculatorState): string {
  if (inFlight || errorMessage) {
    // Empty while waiting, so a result equal to the previous one is still a
    // change and gets announced. Errors have their own alert in the display.
    return ''
  }
  if (current?.kind === 'result') {
    return formatResult(current.value)
  }
  // In a chain, the intermediate result is the first operand: "5 ×".
  return pending
    ? `${formatResult(pending.firstOperand)} ${operatorSymbols[pending.operation]}`
    : ''
}
