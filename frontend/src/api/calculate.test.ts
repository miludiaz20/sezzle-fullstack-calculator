import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { calculate, type CalculationRequest } from './calculate'

const request: CalculationRequest = { operation: 'divide', a: 10, b: 4 }
const serverUnavailable = { type: 'serverUnavailable' }

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('calculate', () => {
  it('posts the request as JSON and returns the result', async () => {
    fetchMock.mockResolvedValue(Response.json({ result: 2.5 }))

    expect(await calculate(request)).toEqual({ type: 'calculationSucceeded', result: 2.5 })

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      '/api/v1/calculate',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{"operation":"divide","a":10,"b":4}',
      }),
    )
  })

  it('accepts a result of zero', async () => {
    fetchMock.mockResolvedValue(Response.json({ result: 0 }))
    expect(await calculate(request)).toEqual({ type: 'calculationSucceeded', result: 0 })
  })

  it.each([400, 422])('returns the API message for a %i', async (status) => {
    const error = { code: 'DIVISION_BY_ZERO', message: 'Cannot divide by zero.' }
    fetchMock.mockResolvedValue(Response.json({ error }, { status }))
    expect(await calculate(request)).toEqual({
      type: 'calculationRejected',
      message: 'Cannot divide by zero.',
    })
  })

  it.each([
    {
      name: 'a 500 with an error body',
      response: () =>
        Response.json(
          { error: { code: 'INTERNAL_ERROR', message: 'Something went wrong.' } },
          { status: 500 },
        ),
    },
    { name: 'a 502 with no body', response: () => new Response(null, { status: 502 }) },
    { name: 'a 200 that is not JSON', response: () => new Response('<html></html>') },
    { name: 'a 200 without a result', response: () => Response.json({}) },
    { name: 'a 200 with a null body', response: () => Response.json(null) },
    { name: 'a 404 that is not from the API', response: () => Response.json({}, { status: 404 }) },
  ])('treats $name as server unavailable', async ({ response }) => {
    fetchMock.mockResolvedValue(response())
    expect(await calculate(request)).toEqual(serverUnavailable)
  })

  it('treats a network error as server unavailable', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    expect(await calculate(request)).toEqual(serverUnavailable)
  })

  it('gives up after 10 seconds', async () => {
    // Replaces the real timer, so the test decides when the time runs out.
    const timer = new AbortController()
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timer.signal)
    fetchMock.mockImplementation(
      (_url, options) =>
        new Promise((_resolve, reject) => {
          options?.signal?.addEventListener('abort', () => reject(new Error('timed out')))
        }),
    )

    const outcome = calculate(request)
    timer.abort()

    expect(await outcome).toEqual(serverUnavailable)
    expect(timeout).toHaveBeenCalledExactlyOnceWith(10_000)
  })
})
