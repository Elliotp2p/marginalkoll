import { describe, expect, it } from 'vitest'
import { decodeBytes, detectDelimiter, parseCsv } from './csv'

describe('decodeBytes', () => {
  it('läser UTF-8 och tar bort BOM', () => {
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode('Intäkt;Kostnad')])
    expect(decodeBytes(bytes)).toEqual({ text: 'Intäkt;Kostnad', encoding: 'utf-8' })
  })
  it('faller tillbaka på Windows-1252 för svensk Excel', () => {
    // "Intäkt;Ö" i Windows-1252: ä = 0xE4, Ö = 0xD6
    const bytes = new Uint8Array([0x49, 0x6e, 0x74, 0xe4, 0x6b, 0x74, 0x3b, 0xd6])
    expect(decodeBytes(bytes)).toEqual({ text: 'Intäkt;Ö', encoding: 'windows-1252' })
  })
})

describe('detectDelimiter', () => {
  it('semikolon med decimalkomma', () => {
    expect(detectDelimiter('Projekt;Intäkt;Kostnad\nA;1 200,50;900,25\nB;300,5;200')).toBe(';')
  })
  it('komma', () => {
    expect(detectDelimiter('Projekt,Intäkt,Kostnad\nA,1200.50,900\nB,300,200')).toBe(',')
  })
  it('komma med citerade decimalkomma-värden', () => {
    expect(detectDelimiter('Projekt,Intäkt\n"A","1 200,50"\n"B","300,5"')).toBe(',')
  })
  it('tabb', () => {
    expect(detectDelimiter('Projekt\tIntäkt\tKostnad\nA\t1200\t900')).toBe('\t')
  })
  it('respekterar sep=-raden från Excel', () => {
    expect(detectDelimiter('sep=,\nA;B,C\n1;2,3')).toBe(',')
  })
})

describe('parseCsv', () => {
  it('hanterar citattecken, dubblerade citattecken och radbrytningar i fält', () => {
    const { rows, unterminatedQuoteLine } = parseCsv('a;"b;c";"say ""hi"""\r\n"multi\nline";2;3\n', ';')
    expect(unterminatedQuoteLine).toBeNull()
    expect(rows).toEqual([
      { line: 1, cells: ['a', 'b;c', 'say "hi"'] },
      { line: 2, cells: ['multi\nline', '2', '3'] },
    ])
  })
  it('radnummer räknar med radbrytningar inne i fält', () => {
    const { rows } = parseCsv('h1;h2\n"x\ny";1\nz;2', ';')
    expect(rows.map((r) => r.line)).toEqual([1, 2, 4])
  })
  it('sista raden utan radbrytning tas med', () => {
    expect(parseCsv('a;b\n1;2', ';').rows).toHaveLength(2)
  })
  it('tar bort sep=-raden men behåller radnumren', () => {
    const { rows } = parseCsv('sep=;\na;b\n1;2', ';')
    expect(rows[0]).toEqual({ line: 2, cells: ['a', 'b'] })
  })
  it('rapporterar citattecken som aldrig stängs', () => {
    const { unterminatedQuoteLine } = parseCsv('a;b\n"öppen;2\n3;4', ';')
    expect(unterminatedQuoteLine).toBe(2)
  })
  it('behåller tomma fält', () => {
    expect(parseCsv('a;;c\n;;', ';').rows).toEqual([
      { line: 1, cells: ['a', '', 'c'] },
      { line: 2, cells: ['', '', ''] },
    ])
  })
})
