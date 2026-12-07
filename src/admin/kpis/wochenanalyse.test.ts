import { describe, it, expect } from 'vitest'
import { betoneZahlen, kennzahlKacheln, saetze } from './wochenanalyse'
import type { KpiVergleichWert } from '../../api/admin/kpiAssistent'

function w(kennzahl: string, label: string, einheit: string, vorwoche: number, jetzt: number): KpiVergleichWert {
  return { kennzahl, label, einheit, vorwoche, jetzt, differenz: jetzt - vorwoche, veraendert: jetzt !== vorwoche }
}

describe('kennzahlKacheln', () => {
  it('fasst Anzahl und Betrag derselben Kennzahl in eine Kachel', () => {
    const k = kennzahlKacheln([
      w('rechnungen_offen_anzahl', 'Offene Rechnungen', 'Anzahl', 130, 173),
      w('rechnungen_offen_chf', 'Offene Rechnungen', 'CHF', 423_162.8, 561_192.35),
    ])
    expect(k).toHaveLength(1)
    expect(k[0].label).toBe('Offene Rechnungen')
    expect(k[0].wert).toBe('173')
    expect(k[0].zusatz).toMatch(/^CHF 561.192$/)
    expect(k[0].differenz).toMatch(/^\+43 · \+CHF 138.030$/)
    expect(k[0].tendenz).toBe('schlechter')
  })

  it('lässt Unverändertes weg und wertet steigende Offerten als besser', () => {
    const k = kennzahlKacheln([
      w('unter_mindestbestand', 'Artikel unter Mindestbestand', 'Anzahl', 168, 168),
      w('offerten_offen_chf', 'Offene Offerten', 'CHF', 100_000, 120_000),
    ])
    expect(k.map(x => x.label)).toEqual(['Offene Offerten'])
    expect(k[0].tendenz).toBe('besser')
    expect(k[0].zusatz).toBeNull()
  })

  it('sinkende Pendenzen sind besser', () => {
    const k = kennzahlKacheln([w('garantie_offen', 'Offene Garantiefälle', 'Anzahl', 4, 2)])
    expect(k[0].tendenz).toBe('besser')
    expect(k[0].differenz).toBe('−2')
  })

  it('ohne Vergleich keine Kacheln', () => {
    expect(kennzahlKacheln(undefined)).toEqual([])
  })
})

describe('saetze', () => {
  it('trennt nach Sätzen, aber nicht in Beträgen', () => {
    expect(saetze('Du hast 1\'403 Projekte. Im Dezember CHF 0.0 bezahlt. Der Gewinn ist null.')).toEqual([
      'Du hast 1\'403 Projekte.', 'Im Dezember CHF 0.0 bezahlt.', 'Der Gewinn ist null.',
    ])
  })
})

describe('betoneZahlen', () => {
  it('hebt Beträge und Prozente hervor, ohne den Satzpunkt', () => {
    const teile = betoneZahlen('Bezahlt CHF 491\'483.46. Marge 12 % höher.')
    expect(teile.filter(t => t.betont).map(t => t.text)).toEqual(['CHF 491\'483.46', '12 %'])
    expect(teile.map(t => t.text).join('')).toBe('Bezahlt CHF 491\'483.46. Marge 12 % höher.')
  })
})
