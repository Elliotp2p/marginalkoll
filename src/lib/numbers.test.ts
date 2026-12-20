import { describe, expect, it } from 'vitest'
import { detectDecimalSeparator, parseNumber } from './numbers'

const val = (raw: string, dec: ',' | '.' = ',') => {
  const r = parseNumber(raw, dec)
  return r.kind === 'number' ? r.value : r.kind
}

describe('parseNumber – svenska format', () => {
  it.each([
    ['1234', 1234],
    ['1 234', 1234],
    ['1\u00a0234\u00a0567', 1234567],
    ['1\u202f234', 1234],
    ['1234,5', 1234.5],
    ['1 234,50', 1234.5],
    ['1.234,50', 1234.5],
    ['1.234.567', 1234567],
    ['1.500', 1500],
    ['0,75', 0.75],
    [',5', 'invalid'],
    ['1 200 kr', 1200],
    ['1200kr', 1200],
    ['SEK 1 200', 1200],
    ['1 200:-', 1200],
    ['12 h', 12],
    ['12,5 tim', 12.5],
    ['-1 200', -1200],
    ['\u22121 200', -1200],
    ['\u20131 200', -1200],
    ['(1 200)', -1200],
    ['1200-', -1200],
    ['+500', 500],
    ['1,23E+05', 123000],
  ])('%s -> %s', (raw, expected) => {
    expect(val(raw, ',')).toBe(expected)
  })
})

describe('parseNumber – internationella format', () => {
  it.each([
    ['1234.5', 1234.5],
    ['1,234.50', 1234.5],
    ['1,234,567', 1234567],
    ['1,500', 1500],
    ['0.5', 0.5],
  ])('%s -> %s', (raw, expected) => {
    expect(val(raw, '.')).toBe(expected)
  })
})

describe('parseNumber – tomma och ogiltiga värden', () => {
  it('tomma celler', () => {
    expect(parseNumber('', ',').kind).toBe('empty')
    expect(parseNumber('   ', ',').kind).toBe('empty')
    expect(parseNumber('-', ',').kind).toBe('empty')
    expect(parseNumber(undefined, ',').kind).toBe('empty')
  })
  it.each(['abc', '12abc', '1,2,3', '1.2.3,4.5', '12 tkr', 'kr', '1,23,45', 'N/A', '#VÄRDEFEL!', '1e999'])(
    '%s är ogiltigt',
    (raw) => {
      expect(parseNumber(raw, ',').kind).toBe('invalid')
    },
  )
  it('tkr tas inte bort tyst (skulle ge fel skala)', () => {
    expect(parseNumber('450 tkr', ',').kind).toBe('invalid')
  })
  it('punkt som decimal i en fil med decimalkomma ger en notering', () => {
    const r = parseNumber('12.5', ',')
    expect(r).toMatchObject({ kind: 'number', value: 12.5 })
    expect(r.kind === 'number' && r.note).toBeTruthy()
  })
  it('ger aldrig -0', () => {
    expect(Object.is(val('-0'), 0)).toBe(true)
  })
})

describe('detectDecimalSeparator', () => {
  it('hittar decimalkomma', () => {
    expect(detectDecimalSeparator(['1 234,50', '200', '12,5'], ';')).toBe(',')
  })
  it('hittar decimalpunkt', () => {
    expect(detectDecimalSeparator(['1234.50', '200', '12.5'], ',')).toBe('.')
  })
  it('heltal i semikolonfil ger decimalkomma', () => {
    expect(detectDecimalSeparator(['1200', '3400'], ';')).toBe(',')
  })
  it('heltal i kommafil ger decimalpunkt', () => {
    expect(detectDecimalSeparator(['1200', '3400'], ',')).toBe('.')
  })
  it('tusental med punkt och decimalkomma', () => {
    expect(detectDecimalSeparator(['1.234,50', '2.000,00'], ';')).toBe(',')
  })
})
