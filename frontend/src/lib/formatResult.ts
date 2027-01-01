const MAX_SIGNIFICANT_DIGITS = 15

/**
 * Formats a number for the display. The rounding hides float64 noise, such as
 * 0.30000000000000004. Never use the output as an operand.
 */
export function formatResult(value: number): string {
  // toPrecision pads with zeros ("0.300000000000000"). Converting back to a
  // number removes them.
  return String(Number(value.toPrecision(MAX_SIGNIFICANT_DIGITS)))
}
