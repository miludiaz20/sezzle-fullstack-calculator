export type BinaryOperation =
  | 'add'
  | 'subtract'
  | 'multiply'
  | 'divide'
  | 'power'
  | 'percentage'

export type CalculationRequest =
  | { operation: BinaryOperation; a: number; b: number }
  | { operation: 'sqrt'; a: number }

export type CalculationOutcome =
  | { type: 'calculationSucceeded'; result: number }
  /** The API answered that the calculation is not possible. */
  | { type: 'calculationRejected'; message: string }
  /** There was no usable answer, so the same request can be tried again. */
  | { type: 'serverUnavailable' }

const TIMEOUT_MILLISECONDS = 10_000

/** Sends one operation to the API. It never throws: every failure is an outcome. */
export async function calculate(request: CalculationRequest): Promise<CalculationOutcome> {
  try {
    const response = await fetch('/api/v1/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(TIMEOUT_MILLISECONDS),
    })
    const body: unknown = await response.json()

    if (response.ok && isSuccessBody(body)) {
      return { type: 'calculationSucceeded', result: body.result }
    }
    const isClientError = response.status >= 400 && response.status < 500
    if (isClientError && isErrorBody(body)) {
      return { type: 'calculationRejected', message: body.error.message }
    }
  } catch {
    // No connection, a timeout or a body that is not JSON. All of them mean the
    // same to the user, and are handled below.
  }
  return { type: 'serverUnavailable' }
}

function isSuccessBody(body: unknown): body is { result: number } {
  return isObject(body) && typeof body.result === 'number'
}

function isErrorBody(body: unknown): body is { error: { message: string } } {
  return isObject(body) && isObject(body.error) && typeof body.error.message === 'string'
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
