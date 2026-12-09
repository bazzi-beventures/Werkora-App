import { describe, it, expect } from 'vitest'
import { gruppiere, kalenderwoche, monatText } from './newsGruppen'

describe('kalenderwoche', () => {
  it('rechnet ISO-Wochen', () => {
    expect(kalenderwoche('2026-12-06')).toBe(49) // Sonntag
    expect(kalenderwoche('2026-12-07')).toBe(50) // Montag
    expect(kalenderwoche('2026-12-09')).toBe(50)
    expect(kalenderwoche('2027-01-01')).toBe(53) // Freitag, gehört zu 2026
    expect(kalenderwoche('2026-01-01')).toBe(1)
  })
})

describe('gruppiere', () => {
  it('teilt nach Monat und KW, Reihenfolge bleibt', () => {
    const a = (f: string) => ({ freigegeben_am: f })
    const g = gruppiere([a('2026-12-10'), a('2026-12-09'), a('2026-12-06'), a('2026-08-25')])
    expect(g.map(m => m.titel)).toEqual(['Dezember 2026', 'August 2026'])
    expect(g[0].wochen.map(w => [w.kw, w.ausgaben.length])).toEqual([[50, 2], [49, 1]])
    expect(g[1].wochen[0].kw).toBe(35)
  })

  it('Monatsname', () => {
    expect(monatText('2026-03-02')).toBe('März 2026')
  })
})
