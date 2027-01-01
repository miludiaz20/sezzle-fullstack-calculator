import { describe, expect, it } from 'vitest'
import { formatResult } from './formatResult'

describe('formatResult', () => {
  it.each([
    { name: 'zero', value: 0, expected: '0' },
    { name: 'an integer', value: 20, expected: '20' },
    { name: 'a negative number', value: -10, expected: '-10' },
    { name: 'a decimal', value: 2.5, expected: '2.5' },
    { name: 'float64 noise', value: 0.30000000000000004, expected: '0.3' },
    { name: 'a repeating decimal', value: 1 / 3, expected: '0.333333333333333' },
    { name: 'rounding up', value: 2 / 3, expected: '0.666666666666667' },
    { name: '15 digits', value: 999999999999999, expected: '999999999999999' },
    { name: 'more than 15 digits', value: 1234567890123456, expected: '1234567890123460' },
    { name: 'a very large number', value: 1e300, expected: '1e+300' },
    { name: 'a very small number', value: 1.5e-10, expected: '1.5e-10' },
  ])('formats $name', ({ value, expected }) => {
    expect(formatResult(value)).toBe(expected)
  })
})
