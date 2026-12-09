import { describe, expect, it } from 'vitest'
import { offeneZeilen, sollText, startStand, weichtAb, zuErfassung } from './inventurModell'
import type { ZaehlPosition } from './inventurModell'

// docs/specs/indirect-materials.md §9: Einzelstück vorhanden / fehlt / defekt, Mengen als Ist-Zahl.

const LASER: ZaehlPosition = { id: 'p-1', bezeichnung: 'Laser', inventar_nr: '9', seriennummer: null,
  fuehrung: 'einzeln', soll_menge: 1, ist_menge: null, befund: null, notiz: null }
const BITS: ZaehlPosition = { id: 'p-2', bezeichnung: 'Bits', inventar_nr: null, seriennummer: null,
  fuehrung: 'menge', soll_menge: 5, ist_menge: null, befund: null, notiz: null }

describe('inventurModell', () => {
  it('übernimmt Gespeichertes als Startstand', () => {
    const s = startStand([{ ...LASER, befund: 'defekt', notiz: 'Linse' }, { ...BITS, ist_menge: 4, befund: 'fehlt' }])
    expect(s['p-1']).toEqual({ befund: 'defekt', ist: '', notiz: 'Linse' })
    expect(s['p-2']).toEqual({ befund: null, ist: '4', notiz: '' })
  })

  it('zählt offene Zeilen und erkennt Abweichungen', () => {
    const s = startStand([LASER, BITS])
    expect(offeneZeilen([LASER, BITS], s)).toBe(2)
    s['p-1'].befund = 'ok'
    s['p-2'].ist = '5'
    expect(offeneZeilen([LASER, BITS], s)).toBe(0)
    expect(weichtAb(LASER, s['p-1'])).toBe(false)
    expect(weichtAb(BITS, s['p-2'])).toBe(false)
    s['p-2'].ist = '4,5'
    expect(weichtAb(BITS, s['p-2'])).toBe(true)
  })

  it('übersetzt in die Anfrage, leere Funde fallen weg', () => {
    const s = startStand([LASER, BITS])
    s['p-1'] = { befund: 'fehlt', ist: '', notiz: ' weg ' }
    s['p-2'].ist = 'x'
    expect(zuErfassung([LASER, BITS], s, [{ bezeichnung: ' Leiter ', ist: '2', notiz: '' },
      { bezeichnung: ' ', ist: '1', notiz: '' }], false)).toEqual({
      positionen: [
        { id: 'p-1', befund: 'fehlt', ist_menge: null, notiz: 'weg' },
        { id: 'p-2', befund: null, ist_menge: null, notiz: null },
      ],
      funde: [{ bezeichnung: 'Leiter', ist_menge: 2, notiz: null }],
      einreichen: false,
    })
  })

  it('beschriftet Nummern und Soll', () => {
    expect(sollText(LASER)).toBe('Nr. 9')
    expect(sollText(BITS)).toBe('Soll 5 Stk.')
  })
})
