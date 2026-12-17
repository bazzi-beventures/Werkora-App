// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { mitKopie, mitPlatz, posFuer, verschiebe, warenReihenfolge } from './warenReihenfolge'
import type { WarenEintrag } from './warenReihenfolge'

// Eine Reihenfolge für Katalog-Material und freie Positionen (offerte-neu §9). Dieselbe
// Regel prüft tests/unit/test_waren_reihenfolge.py für Offerte, AB und Rechnung.

const k = (i: number): WarenEintrag => ({ art: 'katalog', i })
const f = (i: number): WarenEintrag => ({ art: 'frei', i })

describe('warenReihenfolge', () => {
  it('ohne pos wie bisher: erst Material, dann freie Positionen', () => {
    expect(warenReihenfolge([{}, {}], [{}, {}])).toEqual([k(0), k(1), f(0), f(1)])
  })

  it('mit pos über beide Listen', () => {
    expect(warenReihenfolge([{ pos: 2 }], [{ pos: 0 }, { pos: 1 }])).toEqual([f(0), f(1), k(0)])
  })

  it('Zeilen ohne pos (frisch aus der Lieferanten-PDF) stehen hinten', () => {
    expect(warenReihenfolge([{ pos: 1 }], [{ pos: 0 }, {}])).toEqual([f(0), k(0), f(1)])
  })

  it('ungültige pos zählen als keine', () => {
    expect(warenReihenfolge([{ pos: -1 }, { pos: 1.5 }], [{ pos: 0 }])).toEqual([f(0), k(0), k(1)])
  })
})

describe('verschiebe', () => {
  // f0, f1 = Gruppe «Griesser», f2 = ohne Gruppe
  const frei = [{ gruppe: 'Griesser' }, { gruppe: 'Griesser' }, {}]

  it('schiebt wie bisher, wo keine Gruppe im Weg ist', () => {
    expect(verschiebe([k(0), f(2), k(1)], 2, 0, frei)).toEqual([k(1), k(0), f(2)])
  })

  it('Katalog nach unten in eine Gruppe → hinter die Gruppe', () => {
    expect(verschiebe([k(0), f(0), f(1), f(2)], 0, 1, frei)).toEqual([f(0), f(1), k(0), f(2)])
  })

  it('Katalog nach oben in eine Gruppe → vor die Gruppe', () => {
    expect(verschiebe([f(0), f(1), k(0)], 2, 1, frei)).toEqual([k(0), f(0), f(1)])
  })

  it('Katalog per Ziehen mitten in die Gruppe → an den Rand', () => {
    const order = [f(0), f(1), f(2), k(0)]
    expect(verschiebe(order, 3, 1, frei)).toEqual([k(0), f(0), f(1), f(2)])
  })

  it('an den Rand einer Gruppe darf ein Katalog-Artikel', () => {
    expect(verschiebe([f(0), f(1), f(2), k(0)], 3, 2, frei)).toEqual([f(0), f(1), k(0), f(2)])
  })

  it('freie Positionen ziehen wie bisher frei', () => {
    expect(verschiebe([f(0), f(1), f(2)], 2, 1, frei)).toEqual([f(0), f(2), f(1)])
  })

  it('ungültige Indizes ändern nichts', () => {
    const order = [k(0), f(0)]
    expect(verschiebe(order, 0, 5, frei)).toBe(order)
  })
})

describe('Plätze fürs Speichern', () => {
  it('posFuer schreibt den Index der gemeinsamen Liste', () => {
    const rows: { a: number; pos?: number }[] = [{ a: 1 }, { a: 2 }]
    expect(posFuer(rows, 'katalog', [f(0), k(1), k(0)])).toEqual([{ a: 1, pos: 2 }, { a: 2, pos: 1 }])
  })

  it('mitPlatz nummeriert lückenlos in angezeigter Reihenfolge', () => {
    const [m, fr] = mitPlatz([{ pos: 7 }], [{ pos: 3 }, {}])
    expect(m).toEqual([{ pos: 1 }])
    expect(fr).toEqual([{ pos: 0 }, { pos: 2 }])
  })
})

describe('mitKopie (WW-144)', () => {
  it('setzt die Kopie direkt unter das Original', () => {
    expect(mitKopie([k(0), f(0), f(1)], 1, 2)).toEqual([k(0), f(0), f(2), f(1)])
  })

  it('Katalog-Kopie bekommt den neuen Index der Katalog-Liste', () => {
    expect(mitKopie([k(0), f(0)], 0, 1)).toEqual([k(0), k(1), f(0)])
  })

  it('ungültiger Index ändert nichts', () => {
    const order = [k(0)]
    expect(mitKopie(order, 3, 1)).toBe(order)
  })
})
