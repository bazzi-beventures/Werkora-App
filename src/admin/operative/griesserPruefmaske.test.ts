// @vitest-environment node
// Beta griesser_pruefmaske: Titel statt Wiederholung, Raum-Überschriften.
import { describe, it, expect } from 'vitest'
import { buildConfirmedRow, gruppenTitel, raumGruppen, splitRaum, teileProduktname } from './pdfExtractionRows'
import type { PositionState, RowState } from './pdfExtractionRows'

function pos(label: string, p = '001', ek = '100'): PositionState {
  return { label, pos: p, ek_price: ek, selected: true, separate: true }
}

const ROW: RowState = {
  name: 'P206A.01 Lamisol III 90 Konventionell',
  description: 'Führungsschienen FIX',
  quantity: '1', unit: 'Stk', ek_price: '0',
  color: 'VSR 140 Metallic', category: '', margin_pct: '0',
  positions: [
    pos('Wohnen 2450×2300 (Motor ECB6.01)', '001'),
    pos('Wohnen 1800×2300 (Motor ECB6.01)', '002'),
    pos('Küche 1200×1450 (Motor ECB6.01)', '003'),
    pos('Mehrpreis Motor io', ''),
  ],
}

describe('buildConfirmedRow mit gruppen', () => {
  it('setzt Produkt + Farbe als Titel und lässt die Zeile kurz', () => {
    const out = buildConfirmedRow(ROW, null, { gruppen: true })
    expect(out).toHaveLength(4)
    expect(out.every(l => l.gruppe === 'P206A.01 Lamisol III 90 Konventionell · Farbe VSR 140 Metallic')).toBe(true)
    expect(out[0].description).toBe('Wohnen 2450×2300 (Motor ECB6.01)')
    expect(out[3].description).toBe('Mehrpreis Motor io')
  })

  it('ohne gruppen bleibt alles wie bisher', () => {
    const out = buildConfirmedRow(ROW, null)
    expect(out[0].gruppe).toBeUndefined()
    expect(out[0].description).toBe(
      'P206A.01 Lamisol III 90 Konventionell — Wohnen 2450×2300 (Motor ECB6.01), Farbe VSR 140 Metallic')
  })

  it('abgewählte Positionen fallen weg', () => {
    const row = { ...ROW, positions: ROW.positions.map((p, i) => ({ ...p, selected: i !== 1 })) }
    expect(buildConfirmedRow(row, null, { gruppen: true })).toHaveLength(3)
  })
})

describe('Raum-Überschriften', () => {
  it('teilt Raum und Rest', () => {
    expect(splitRaum('Büro 1.OG 1050×1235 (Kurbel)')).toEqual({ raum: 'Büro 1.OG', rest: '1050×1235 (Kurbel)' })
    expect(splitRaum('2168×2525 (Motor ECM6.51)')).toEqual({ raum: '', rest: '2168×2525 (Motor ECM6.51)' })
    expect(splitRaum('Endschiene einbrennlackiert')).toEqual({ raum: '', rest: 'Endschiene einbrennlackiert' })
  })

  it('fasst aufeinanderfolgende Räume zusammen, Mehrpreise eigens', () => {
    expect(raumGruppen(ROW.positions)).toEqual([
      { titel: 'Wohnen', indizes: [0, 1] },
      { titel: 'Küche', indizes: [2] },
      { titel: 'Mehr-/Minderpreise', indizes: [3] },
    ])
  })

  it('neue leere Position bekommt keine Überschrift', () => {
    expect(raumGruppen([pos('', '')])).toEqual([{ titel: '', indizes: [0] }])
  })
})

describe('Kopf', () => {
  it('trennt Kommissionsnummer und Bezeichnung', () => {
    expect(teileProduktname('P206A.01 Lamisol III 90')).toEqual({ kn: 'P206A.01', bezeichnung: 'Lamisol III 90' })
    expect(teileProduktname('P211C.03, Lamisol III 70 Fix')).toEqual({ kn: 'P211C.03', bezeichnung: 'Lamisol III 70 Fix' })
    expect(teileProduktname('Lamellenstore')).toEqual({ kn: '', bezeichnung: 'Lamellenstore' })
  })

  it('Titel ohne Farbe ist nur der Name', () => {
    expect(gruppenTitel('P206A.01 Lamisol', '')).toBe('P206A.01 Lamisol')
  })
})

describe('Titel lieferantenneutral', () => {
  it('Stobag mit separater Position: Produktzeile und Position unter einem Titel', () => {
    const row: RowState = {
      ...ROW, name: 'Rolpac III', description: 'Tuch 1A', color: '',
      positions: [
        { label: 'Grundpreis', ek_price: '500', selected: true, separate: false },
        { label: 'Motor io', ek_price: '120', selected: true, separate: true },
      ],
    }
    const out = buildConfirmedRow(row, null, { gruppen: true })
    expect(out.map(l => [l.gruppe, l.description])).toEqual([
      ['Rolpac III', 'Tuch 1A'],
      ['Rolpac III', 'Motor io'],
    ])
  })

  it('einzeilige Karte bekommt keinen Titel', () => {
    const row: RowState = { ...ROW, name: 'Rolpac III', description: 'Tuch 1A', color: '', positions: [], ek_price: '500' }
    const out = buildConfirmedRow(row, null, { gruppen: true })
    expect(out).toHaveLength(1)
    expect(out[0].gruppe).toBeUndefined()
    expect(out[0].description).toBe('Rolpac III — Tuch 1A')
  })
})
