import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CalculationRequest } from '../api/calculate'
import { SERVER_UNAVAILABLE_MESSAGE } from '../calculator/calculatorReducer'
import { Calculator } from './Calculator'

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  render(<Calculator />)
})

afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
})

/** Accessible names of the keys that are not digits. */
const keyNames: Record<string, string> = {
  '+': 'Add',
  '−': 'Subtract',
  '×': 'Multiply',
  '÷': 'Divide',
  'xʸ': 'Power',
  '%of': 'Percent of',
  '√': 'Square root',
  '=': 'Equals',
  '.': 'Decimal point',
  '±': 'Change sign',
  '⌫': 'Backspace',
  C: 'Clear',
}

function keyButton(key: string): HTMLElement {
  return screen.getByRole('button', { name: keyNames[key] ?? key })
}

/** Clicks keys written as in SPEC.md, and waits for each response. */
async function press(keys: string) {
  const user = userEvent.setup()
  // "% of" is one key whose name contains a space.
  for (const key of keys.replaceAll('% of', '%of').split(' ')) {
    await user.click(keyButton(key))
    await waitFor(() => expect(keyButton('C')).toHaveAttribute('aria-disabled', 'false'))
  }
}

function display() {
  return within(screen.getByRole('group', { name: 'Display' }))
}

function sentRequests(): unknown[] {
  return fetchMock.mock.calls.map(([, options]) => JSON.parse(String(options?.body)))
}

function respondWith(result: number) {
  fetchMock.mockResolvedValueOnce(Response.json({ result }))
}

describe('key sequences from SPEC.md section 6', () => {
  const sequences: {
    keys: string
    exchanges: { request: CalculationRequest; result: number }[]
    shown: string
  }[] = [
    {
      keys: '2 + 3 × 4 =',
      exchanges: [
        { request: { operation: 'add', a: 2, b: 3 }, result: 5 },
        { request: { operation: 'multiply', a: 5, b: 4 }, result: 20 },
      ],
      shown: '20',
    },
    {
      keys: '5 + × 3 =',
      exchanges: [{ request: { operation: 'multiply', a: 5, b: 3 }, result: 15 }],
      shown: '15',
    },
    {
      keys: '9 + 1 6 √ =',
      exchanges: [
        { request: { operation: 'sqrt', a: 16 }, result: 4 },
        { request: { operation: 'add', a: 9, b: 4 }, result: 13 },
      ],
      shown: '13',
    },
    {
      keys: '1 5 % of 2 0 0 =',
      exchanges: [{ request: { operation: 'percentage', a: 15, b: 200 }, result: 30 }],
      shown: '30',
    },
    {
      keys: '5 ± × 2 =',
      exchanges: [{ request: { operation: 'multiply', a: -5, b: 2 }, result: -10 }],
      shown: '-10',
    },
    {
      keys: '2 + 3 = × 4 =',
      exchanges: [
        { request: { operation: 'add', a: 2, b: 3 }, result: 5 },
        { request: { operation: 'multiply', a: 5, b: 4 }, result: 20 },
      ],
      shown: '20',
    },
    {
      keys: '2 + 3 = 7',
      exchanges: [{ request: { operation: 'add', a: 2, b: 3 }, result: 5 }],
      shown: '7',
    },
    {
      keys: '2 + 3 = =',
      exchanges: [{ request: { operation: 'add', a: 2, b: 3 }, result: 5 }],
      shown: '5',
    },
    { keys: '1 . 5 . 2', exchanges: [], shown: '1.52' },
    {
      // The second request proves that the unrounded result is used.
      keys: '1 ÷ 3 × 3 =',
      exchanges: [
        { request: { operation: 'divide', a: 1, b: 3 }, result: 0.3333333333333333 },
        { request: { operation: 'multiply', a: 0.3333333333333333, b: 3 }, result: 1 },
      ],
      shown: '1',
    },
    {
      keys: '5 × ⌫ − 3 =',
      exchanges: [{ request: { operation: 'subtract', a: 5, b: 3 }, result: 2 }],
      shown: '2',
    },
    {
      keys: '5 × − ⌫ ⌫ − 3 =',
      exchanges: [{ request: { operation: 'subtract', a: 5, b: 3 }, result: 2 }],
      shown: '2',
    },
    { keys: '9 × ⌫ ⌫', exchanges: [], shown: '0' },
    { keys: '1 2 + ⌫ ⌫', exchanges: [], shown: '1' },
    { keys: '5 + ⌫ 7', exchanges: [], shown: '57' },
    { keys: '1 . 5 0 × ⌫', exchanges: [], shown: '1.50' },
    { keys: '× ⌫ − 5', exchanges: [], shown: '-5' },
    {
      keys: '2 + 3 × ⌫ × 4 =',
      exchanges: [
        { request: { operation: 'add', a: 2, b: 3 }, result: 5 },
        { request: { operation: 'multiply', a: 5, b: 4 }, result: 20 },
      ],
      shown: '20',
    },
    {
      // The second request proves that the returned number is not rounded.
      keys: '1 ÷ 3 × ⌫ × 3 =',
      exchanges: [
        { request: { operation: 'divide', a: 1, b: 3 }, result: 0.3333333333333333 },
        { request: { operation: 'multiply', a: 0.3333333333333333, b: 3 }, result: 1 },
      ],
      shown: '1',
    },
    {
      keys: '− 5 + 8 =',
      exchanges: [{ request: { operation: 'add', a: -5, b: 8 }, result: 3 }],
      shown: '3',
    },
    {
      keys: '× 5 =',
      exchanges: [{ request: { operation: 'multiply', a: 0, b: 5 }, result: 0 }],
      shown: '0',
    },
    {
      keys: '5 × − 3 =',
      exchanges: [{ request: { operation: 'multiply', a: 5, b: -3 }, result: -15 }],
      shown: '-15',
    },
    {
      keys: '5 × 3 ± =',
      exchanges: [{ request: { operation: 'multiply', a: 5, b: -3 }, result: -15 }],
      shown: '-15',
    },
    {
      keys: '5 − − 3 =',
      exchanges: [{ request: { operation: 'subtract', a: 5, b: -3 }, result: 8 }],
      shown: '8',
    },
    {
      keys: '5 + − 3 =',
      exchanges: [{ request: { operation: 'add', a: 5, b: -3 }, result: 2 }],
      shown: '2',
    },
    {
      keys: '2 + 3 = − 1 =',
      exchanges: [
        { request: { operation: 'add', a: 2, b: 3 }, result: 5 },
        { request: { operation: 'subtract', a: 5, b: 1 }, result: 4 },
      ],
      shown: '4',
    },
    {
      keys: '5 × − + 3 =',
      exchanges: [{ request: { operation: 'add', a: 5, b: 3 }, result: 8 }],
      shown: '8',
    },
    { keys: '0 − 5', exchanges: [], shown: '-5' },
    {
      keys: '5 × 0 − 3 =',
      exchanges: [
        { request: { operation: 'multiply', a: 5, b: 0 }, result: 0 },
        { request: { operation: 'subtract', a: 0, b: 3 }, result: -3 },
      ],
      shown: '-3',
    },
    {
      keys: '5 − 5 = − 3 =',
      exchanges: [
        { request: { operation: 'subtract', a: 5, b: 5 }, result: 0 },
        { request: { operation: 'subtract', a: 0, b: 3 }, result: -3 },
      ],
      shown: '-3',
    },
    {
      keys: '± 5 × 2 =',
      exchanges: [{ request: { operation: 'multiply', a: -5, b: 2 }, result: -10 }],
      shown: '-10',
    },
    {
      keys: '5 × ± 3 =',
      exchanges: [{ request: { operation: 'multiply', a: 5, b: -3 }, result: -15 }],
      shown: '-15',
    },
    { keys: '± ± 5', exchanges: [], shown: '5' },
    {
      keys: '5 × ± ± 3 =',
      exchanges: [{ request: { operation: 'multiply', a: 5, b: 3 }, result: 15 }],
      shown: '15',
    },
  ]

  it.each(sequences)('$keys shows $shown', async ({ keys, exchanges, shown }) => {
    exchanges.forEach(({ result }) => respondWith(result))
    await press(keys)
    expect(display().getByText(shown)).toBeInTheDocument()
    expect(sentRequests()).toEqual(exchanges.map(({ request }) => request))
  })

  it('8 ÷ 0 = shows the API message, then 5 starts a new entry', async () => {
    const error = { code: 'DIVISION_BY_ZERO', message: 'Cannot divide by zero.' }
    fetchMock.mockResolvedValueOnce(Response.json({ error }, { status: 422 }))

    await press('8 ÷ 0 =')
    expect(display().getByText('Cannot divide by zero.')).toBeInTheDocument()

    await press('5')
    expect(display().queryByText('Cannot divide by zero.')).not.toBeInTheDocument()
    expect(display().getByText('5')).toBeInTheDocument()
  })

  it.each(['− 5', '± 5'])('8 ÷ 0 =, then %s starts a new entry, -5', async (keys) => {
    const error = { code: 'DIVISION_BY_ZERO', message: 'Cannot divide by zero.' }
    fetchMock.mockResolvedValueOnce(Response.json({ error }, { status: 422 }))

    await press(`8 ÷ 0 = ${keys}`)
    expect(display().queryByText('Cannot divide by zero.')).not.toBeInTheDocument()
    expect(display().getByText('-5')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledOnce()
  })

  it('− 9 √ shows the error for a negative square root', async () => {
    const message = 'Cannot take the square root of a negative number.'
    const error = { code: 'NEGATIVE_SQUARE_ROOT', message }
    fetchMock.mockResolvedValueOnce(Response.json({ error }, { status: 422 }))

    await press('− 9 √')
    expect(sentRequests()).toEqual([{ operation: 'sqrt', a: -9 }])
    expect(display().getByText(message)).toBeInTheDocument()
  })

  it('5 + 3 ⌫ ⌫ shows 5, with nothing pending', async () => {
    await press('5 + 3 ⌫')
    expect(display().getByText('5 +')).toBeInTheDocument()
    expect(keyButton('⌫')).toHaveAttribute('aria-disabled', 'false')

    await press('⌫')
    expect(display().queryByText('5 +')).not.toBeInTheDocument()
    expect(display().getByText('5')).toBeInTheDocument()
    expect(keyButton('⌫')).toHaveAttribute('aria-disabled', 'false')
  })

  it('2 + 3 × ⌫ shows 5, and ⌫ is then disabled', async () => {
    respondWith(5)
    await press('2 + 3 × ⌫')
    expect(display().queryByText('5 ×')).not.toBeInTheDocument()
    expect(display().getByText('5')).toBeInTheDocument()
    expect(keyButton('⌫')).toHaveAttribute('aria-disabled', 'true')
  })

  it('− 5 × shows (-5) × on the upper line only', async () => {
    await press('− 5')
    expect(display().getByText('-5')).toBeInTheDocument()
    await press('×')
    expect(display().getByText('(-5) ×')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(/^-5 ×$/)
  })

  it('5 × − = keeps = disabled and sends no request', async () => {
    await press('5 × −')
    expect(keyButton('=')).toHaveAttribute('aria-disabled', 'true')

    await press('=')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(display().getByText('5 ×')).toBeInTheDocument()
    expect(display().getByText('-')).toBeInTheDocument()
  })
})

describe('display', () => {
  it('starts at 0', () => {
    expect(display().getByText('0')).toBeInTheDocument()
  })

  it('shows the intermediate result in the pending operation', async () => {
    respondWith(5)
    await press('2 +')
    expect(display().getByText('2 +')).toBeInTheDocument()
    await press('3 ×')
    expect(display().getByText('5 ×')).toBeInTheDocument()
  })

  it('rounds results for display only', async () => {
    respondWith(0.30000000000000004)
    respondWith(0.6000000000000001)
    await press('. 1 + . 2 =')
    expect(display().getByText('0.3')).toBeInTheDocument()

    await press('× 2 =')
    expect(sentRequests()[1]).toEqual({ operation: 'multiply', a: 0.30000000000000004, b: 2 })
  })
})

describe('server unavailable', () => {
  it('keeps the operation, and the same key retries it', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    respondWith(5)

    await press('2 + 3 =')
    expect(display().getByText(SERVER_UNAVAILABLE_MESSAGE)).toBeInTheDocument()
    expect(display().getByText('2 +')).toBeInTheDocument()
    expect(display().getByText('3')).toBeInTheDocument()

    await press('=')
    expect(display().queryByText(SERVER_UNAVAILABLE_MESSAGE)).not.toBeInTheDocument()
    expect(display().getByText('5')).toBeInTheDocument()
    expect(sentRequests()).toEqual([
      { operation: 'add', a: 2, b: 3 },
      { operation: 'add', a: 2, b: 3 },
    ])
  })
})

describe('keys', () => {
  it('has the 22 keys, each with an accessible name', () => {
    const names = [...'0123456789', ...Object.values(keyNames)]
    expect(screen.getAllByRole('button')).toHaveLength(names.length)
    names.forEach((name) => expect(screen.getByRole('button', { name })).toBeInTheDocument())
  })

  it('are in the order of the layout, four columns per row', () => {
    // C and ⌫ are two columns wide, so the first row has only two keys.
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
      ...['C', '⌫'],
      ...['√', 'xʸ', '% of', '÷'],
      ...['7', '8', '9', '×'],
      ...['4', '5', '6', '−'],
      ...['1', '2', '3', '+'],
      ...['±', '0', '.', '='],
    ])
    expect(keyButton('C')).toHaveClass('key-wide')
    expect(keyButton('⌫')).toHaveClass('key-wide')
  })

  it('enables √ and every operator at the start', () => {
    for (const key of ['√', '+', '−', '×', '÷', 'xʸ', '%of']) {
      expect(keyButton(key)).toHaveAttribute('aria-disabled', 'false')
    }
  })

  it('shows = and √ as disabled until their operands are present', async () => {
    await press('2')
    expect(keyButton('√')).toHaveAttribute('aria-disabled', 'false')
    expect(keyButton('=')).toHaveAttribute('aria-disabled', 'true')
    await press('+')
    expect(keyButton('√')).toHaveAttribute('aria-disabled', 'true')
    await press('3')
    expect(keyButton('=')).toHaveAttribute('aria-disabled', 'false')
  })

  it('disables every key during a request and keeps the focus', async () => {
    fetchMock.mockReturnValue(new Promise(() => {}))
    await press('2 + 3')
    const user = userEvent.setup()
    await user.click(keyButton('='))

    screen
      .getAllByRole('button')
      .forEach((button) => expect(button).toHaveAttribute('aria-disabled', 'true'))
    expect(keyButton('=')).toHaveFocus()

    await user.click(keyButton('='))
    await user.click(keyButton('7'))
    expect(fetchMock).toHaveBeenCalledOnce()
    expect(display().getByText('3')).toBeInTheDocument()
  })
})
