import { describe, expect, it } from 'vitest'
import {
  brennendeKerzen, ersterAdvent, festtag, istWeihnachtszeit, msBisNeujahr, tagesSchluessel, vierterAdvent,
} from './advent'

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

  it('lässt vom 24. bis 26. Dezember alle vier brennen, danach keine', () => {
    expect(brennendeKerzen(d(2023, 12, 24))).toBe(4)
    expect(brennendeKerzen(d(2026, 12, 26, 23))).toBe(4)
    expect(brennendeKerzen(d(2026, 12, 27))).toBe(0)
    expect(brennendeKerzen(d(2027, 1, 6))).toBe(0)
  })

  it('kennt die Weihnachtszeit', () => {
    expect(istWeihnachtszeit(d(2026, 11, 28))).toBe(false)
    expect(istWeihnachtszeit(d(2026, 11, 29))).toBe(true)
    expect(istWeihnachtszeit(d(2026, 12, 26, 23))).toBe(true)
    expect(istWeihnachtszeit(d(2026, 12, 27, 0))).toBe(false)
    expect(istWeihnachtszeit(d(2026, 12, 31))).toBe(false)
    expect(istWeihnachtszeit(d(2027, 1, 1))).toBe(false)
    expect(istWeihnachtszeit(d(2027, 7, 1))).toBe(false)
    // nächstes Jahr von selbst wieder da
    expect(istWeihnachtszeit(d(2027, 11, 28))).toBe(true)
  })

  it('bildet den Tages-Schlüssel im lokalen Datum', () => {
    expect(tagesSchluessel(d(2026, 12, 7, 23))).toBe('2026-12-07')
  })

  it('kennt die Festtage für Schlitten und Feuerwerk', () => {
    expect(festtag(d(2026, 12, 23, 23))).toBeNull()
    expect(festtag(d(2026, 12, 24))).toBe('weihnachten')
    expect(festtag(d(2026, 12, 25, 23))).toBe('weihnachten')
    expect(festtag(d(2026, 12, 26))).toBeNull()
    expect(festtag(d(2026, 12, 31))).toBe('silvester')
    expect(festtag(d(2027, 1, 1, 22))).toBe('silvester')
    expect(festtag(d(2027, 1, 2))).toBeNull()
  })

  it('rechnet bis Mitternacht nur an Silvester', () => {
    expect(msBisNeujahr(new Date(2026, 11, 31, 23, 59, 50))).toBe(10_000)
    expect(msBisNeujahr(new Date(2026, 11, 30, 23, 59, 50))).toBeNull()
    expect(msBisNeujahr(new Date(2027, 0, 1, 0, 0, 5))).toBeNull()
  })
})
