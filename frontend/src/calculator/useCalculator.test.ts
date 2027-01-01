import { act, renderHook, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SERVER_UNAVAILABLE_MESSAGE, type KeyAction } from './calculatorReducer'
import { useCalculator } from './useCalculator'

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
})

const twoPlusThree: KeyAction[] = [
  { type: 'digit', digit: '2' },
  { type: 'operator', operation: 'add' },
  { type: 'digit', digit: '3' },
]
const equals: KeyAction = { type: 'equals' }

function renderCalculator() {
  // StrictMode is on in main.tsx, and it can run effects twice.
  const { result } = renderHook(useCalculator, { wrapper: StrictMode })
  return {
    current: () => result.current.state,
    press: (keys: KeyAction[]) => act(() => keys.forEach((key) => result.current.pressKey(key))),
  }
}

describe('useCalculator', () => {
  it('sends 2 + 3 = once and stores the result', async () => {
    fetchMock.mockResolvedValue(Response.json({ result: 5 }))
    const calculator = renderCalculator()

    calculator.press(twoPlusThree)
    expect(fetchMock).not.toHaveBeenCalled()

    calculator.press([equals])
    expect(calculator.current().inFlight).not.toBeNull()

    await waitFor(() => expect(calculator.current().current).toEqual({ kind: 'result', value: 5 }))
    expect(calculator.current().inFlight).toBeNull()
    expect(fetchMock).toHaveBeenCalledOnce()
    expect(fetchMock.mock.calls[0]?.[1]?.body).toBe('{"operation":"add","a":2,"b":3}')
  })

  it('sends the same request again after a network failure', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    fetchMock.mockResolvedValueOnce(Response.json({ result: 5 }))
    const calculator = renderCalculator()

    calculator.press([...twoPlusThree, equals])
    await waitFor(() =>
      expect(calculator.current().errorMessage).toBe(SERVER_UNAVAILABLE_MESSAGE),
    )

    calculator.press([equals])
    await waitFor(() => expect(calculator.current().current).toEqual({ kind: 'result', value: 5 }))
    expect(calculator.current().errorMessage).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[1]?.[1]?.body).toBe(fetchMock.mock.calls[0]?.[1]?.body)
  })
})
