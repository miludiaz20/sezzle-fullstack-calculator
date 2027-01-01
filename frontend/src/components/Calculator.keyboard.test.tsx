import { createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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

function button(name: string): HTMLElement {
  return screen.getByRole('button', { name })
}

/** Types keys separated by spaces, and waits for each response. */
async function type(keys: string) {
  const user = userEvent.setup()
  for (const key of keys.split(' ')) {
    await user.keyboard(key)
    await waitFor(() => expect(button('Clear')).toHaveAttribute('aria-disabled', 'false'))
  }
}

function display() {
  return within(screen.getByRole('group', { name: 'Display' }))
}

function sentRequests(): unknown[] {
  return fetchMock.mock.calls.map(([, options]) => JSON.parse(String(options?.body)))
}

function respondWith(...results: number[]) {
  results.forEach((result) => fetchMock.mockResolvedValueOnce(Response.json({ result })))
}

describe('physical keyboard', () => {
  it('calculates 1 , 5 * 2 Enter', async () => {
    respondWith(3)
    await type('1 , 5 * 2 {Enter}')
    expect(sentRequests()).toEqual([{ operation: 'multiply', a: 1.5, b: 2 }])
    expect(display().getByText('3')).toBeInTheDocument()
  })

  it.each([
    { key: '+', operation: 'add' },
    { key: '-', operation: 'subtract' },
    { key: '*', operation: 'multiply' },
    { key: '/', operation: 'divide' },
    { key: '^', operation: 'power' },
  ])('sends $operation for $key', async ({ key, operation }) => {
    respondWith(1)
    await type(`8 ${key} 2 {Enter}`)
    expect(sentRequests()).toEqual([{ operation, a: 8, b: 2 }])
  })

  it('calculates with the = key, like Enter', async () => {
    respondWith(5)
    await type('2 + 3 =')
    expect(sentRequests()).toEqual([{ operation: 'add', a: 2, b: 3 }])
    expect(display().getByText('5')).toBeInTheDocument()
  })

  it('edits with Backspace and clears with Escape', async () => {
    await type('1 . 5 {Backspace}')
    expect(display().getByText('1.')).toBeInTheDocument()
    await type('{Escape}')
    expect(display().getByText('0')).toBeInTheDocument()
  })

  it('removes a pending operator with Backspace', async () => {
    respondWith(2)
    await type('5 * {Backspace} - 3 {Enter}')
    expect(sentRequests()).toEqual([{ operation: 'subtract', a: 5, b: 3 }])
  })

  it('ignores keys that the calculator does not use', async () => {
    await type('7 a')
    expect(display().getByText('7')).toBeInTheDocument()
  })
})

describe('the physical - follows the same rules as the − button', () => {
  it('is a sign at the start and subtracts from a result', async () => {
    respondWith(3, 2)
    await type('- 5 + 8 {Enter} - 1 {Enter}')
    expect(sentRequests()).toEqual([
      { operation: 'add', a: -5, b: 8 },
      { operation: 'subtract', a: 3, b: 1 },
    ])
  })

  it.each([
    { keys: '5 * - 3 {Enter}', request: { operation: 'multiply', a: 5, b: -3 } },
    { keys: '5 - - 3 {Enter}', request: { operation: 'subtract', a: 5, b: -3 } },
    { keys: '5 * - + 3 {Enter}', request: { operation: 'add', a: 5, b: 3 } },
  ])('is a sign after an operator: $keys', async ({ keys, request }) => {
    respondWith(1)
    await type(keys)
    expect(sentRequests()).toEqual([request])
  })

  it('does not send 5 * - Enter', async () => {
    await type('5 * - {Enter}')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(display().getByText('-')).toBeInTheDocument()
  })

  it('starts a negative entry after a calculation error', async () => {
    const error = { code: 'DIVISION_BY_ZERO', message: 'Cannot divide by zero.' }
    fetchMock.mockResolvedValueOnce(Response.json({ error }, { status: 422 }))
    await type('8 / 0 {Enter} - 5')
    expect(display().getByText('-5')).toBeInTheDocument()
  })
})

describe('held keys', () => {
  /** Sends the events of a held key: one normal keydown, then repeated ones. */
  function hold(key: string, target: Element | Window = window) {
    const events = [false, true, true].map((repeat) =>
      createEvent.keyDown(target, { key, repeat }),
    )
    events.forEach((event) => fireEvent(target, event))
    return events
  }

  it('repeats digits and Backspace', async () => {
    hold('7')
    expect(display().getByText('777')).toBeInTheDocument()
    await type('1 2')
    hold('Backspace')
    expect(display().getByText('77')).toBeInTheDocument()
  })

  it('subtracts only once when - is held after a number', async () => {
    await type('5')
    hold('-')
    expect(display().getByText('5 −')).toBeInTheDocument()
    expect(display().getByText('0')).toBeInTheDocument()
    expect(display().queryByText('-')).not.toBeInTheDocument()
  })

  it('does not retry by itself when Enter is held after a failure', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    await type('2 + 3 {Enter}')
    fireEvent.keyDown(window, { key: 'Enter', repeat: true })
    expect(fetchMock).toHaveBeenCalledOnce()
  })

  it('never clicks the focused button when Enter is held', async () => {
    respondWith(5)
    await type('2 + 3')
    button('7').focus()

    // The browser clicks the button unless every keydown is prevented.
    const events = hold('Enter', button('7'))
    expect(events.map((event) => event.defaultPrevented)).toEqual([true, true, true])

    expect(await display().findByText('5')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledOnce()
  })
})

describe('focus and shortcuts', () => {
  it('means = for Enter even when another button has focus', async () => {
    respondWith(5)
    await type('2 + 3')
    button('7').focus()
    await type('{Enter}')
    expect(sentRequests()).toEqual([{ operation: 'add', a: 2, b: 3 }])
    expect(display().getByText('5')).toBeInTheDocument()
  })

  it('does not click the focused button with Enter when = is disabled', async () => {
    button('7').focus()
    await type('{Enter}')
    expect(display().getByText('0')).toBeInTheDocument()
  })

  it('activates the focused button with Space', async () => {
    button('7').focus()
    await userEvent.keyboard(' ')
    expect(display().getByText('7')).toBeInTheDocument()
  })

  it.each([{ ctrlKey: true }, { metaKey: true }, { altKey: true }])(
    'leaves browser shortcuts alone: %o and -',
    (modifier) => {
      const event = createEvent.keyDown(window, { key: '-', ...modifier })
      fireEvent(window, event)
      expect(event.defaultPrevented).toBe(false)
      expect(display().getByText('0')).toBeInTheDocument()
    },
  )

  it('accepts ^ typed with AltGr, which Windows reports as Ctrl and Alt', () => {
    fireEvent.keyDown(window, { key: '^', ctrlKey: true, altKey: true, modifierAltGraph: true })
    expect(display().getByText('0 xʸ')).toBeInTheDocument()
  })
})

describe('screen reader announcements', () => {
  it('announces results, but not the digits', async () => {
    respondWith(5, 20)
    const status = screen.getByRole('status')

    await type('2')
    expect(status).toBeEmptyDOMElement()
    await type('+')
    const beforeDigit = status.textContent
    await type('3')
    expect(status).toHaveTextContent(beforeDigit ?? '')

    await type('*')
    expect(status).toHaveTextContent('5 ×')
    await type('4 {Enter}')
    expect(status).toHaveTextContent(/^20$/)
  })

  it('empties the announcement during a request, so an equal result is announced again', async () => {
    respondWith(1)
    await type('1 * 1 {Enter}')
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent(/^1$/)

    fetchMock.mockReturnValueOnce(new Promise(() => {}))
    await userEvent.click(button('Square root'))
    expect(status).toBeEmptyDOMElement()
  })

  it('announces errors in an alert', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    const alert = screen.getByRole('alert')
    expect(alert).toBeEmptyDOMElement()

    await type('2 + 3 {Enter}')
    expect(alert).toHaveTextContent(SERVER_UNAVAILABLE_MESSAGE)
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })
})
