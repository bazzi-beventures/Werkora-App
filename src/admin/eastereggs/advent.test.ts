import { describe, expect, it } from 'vitest'
import { brennendeKerzen, ersterAdvent, istWeihnachtszeit, tagesSchluessel, vierterAdvent } from './advent'

const d = (j: number, m: number, t: number, h = 12) => new Date(j, m - 1, t, h)

describe('Adventskalender', () => {
  it('kennt die Adventssonntage', () => {
    // 2026: 1. Advent 29.11., 4. Advent 20.12.
    expect(ersterAdvent(2026)).toEqual(d(2026, 11, 29, 0))
    expect(vierterAdvent(2026)).toEqual(d(2026, 12, 20, 0))
    // Heiligabend auf einem Sonntag: dann ist er selbst der vierte Advent.
    expect(vierterAdvent(2023)).toEqual(d(2023, 12, 24, 0))
    expect(ersterAdvent(2023)).toEqual(d(2023, 12, 3, 0))
    // Frühester möglicher erster Advent.
    expect(ersterAdvent(2027)).toEqual(d(2027, 11, 28, 0))
  })

  it('zündet je Adventssonntag eine Kerze mehr', () => {
    expect(brennendeKerzen(d(2026, 11, 28))).toBe(0)
    expect(brennendeKerzen(d(2026, 11, 29, 0))).toBe(1)
    expect(brennendeKerzen(d(2026, 12, 5))).toBe(1)
    expect(brennendeKerzen(d(2026, 12, 6))).toBe(2)
    expect(brennendeKerzen(d(2026, 12, 7))).toBe(2)
    expect(brennendeKerzen(d(2026, 12, 13))).toBe(3)
    expect(brennendeKerzen(d(2026, 12, 20))).toBe(4)
    expect(brennendeKerzen(d(2026, 12, 23, 23))).toBe(4)
  })

  it('lässt ab Heiligabend bis Dreikönig alle vier brennen', () => {
    expect(brennendeKerzen(d(2023, 12, 24))).toBe(4)
    expect(brennendeKerzen(d(2026, 12, 31))).toBe(4)
    expect(brennendeKerzen(d(2027, 1, 6, 23))).toBe(4)
    expect(brennendeKerzen(d(2027, 1, 7))).toBe(0)
  })

  it('kennt die Weihnachtszeit', () => {
    expect(istWeihnachtszeit(d(2026, 11, 28))).toBe(false)
    expect(istWeihnachtszeit(d(2026, 11, 29))).toBe(true)
    expect(istWeihnachtszeit(d(2027, 1, 6))).toBe(true)
    expect(istWeihnachtszeit(d(2027, 1, 7))).toBe(false)
    expect(istWeihnachtszeit(d(2027, 7, 1))).toBe(false)
  })

  it('bildet den Tages-Schlüssel im lokalen Datum', () => {
    expect(tagesSchluessel(d(2026, 12, 7, 23))).toBe('2026-12-07')
  })
})
