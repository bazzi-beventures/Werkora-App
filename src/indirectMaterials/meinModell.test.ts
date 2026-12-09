import { describe, expect, it } from 'vitest'
import type { ImMein, MeinFahrzeug, MeinGegenstand, MeinVorgang } from '../api/indirectMaterialsMein'
import { faellig, kachelText, kachelTitel, menge, nummern, stehtAn, termine } from './meinModell'

// docs/specs/indirect-materials.md §8: «Mein Fahrzeug», ohne Fahrzeug «Mein Werkzeug».

function fahrzeug(over: Partial<MeinFahrzeug> = {}): MeinFahrzeug {
  return {
    id: 'v-1', name: 'Bus 3', kennzeichen: 'ZH 123', marke_modell: null, art: 'lieferwagen',
    mfk_faellig_am: null, service_faellig_am: null, image_url: null, an_bord: [], ...over,
  }
}

function gegenstand(over: Partial<MeinGegenstand> = {}): MeinGegenstand {
  return {
    indirect_material_id: 'm-1', bezeichnung: 'Bohrhammer', kategorie: null, fuehrung: 'einzeln',
    inventar_nr: '7', seriennummer: null, hersteller: null, typ: null, naechste_pruefung_am: null,
    zustand: 'ok', menge: 1, image_url: null, gemeldet: null, ...over,
  }
}

function vorgang(over: Partial<MeinVorgang> = {}): MeinVorgang {
  return {
    id: 'h-1', art: 'uebergabe', created_at: null, vehicle_name: null, km_stand: null, bemerkung: null,
    positionen: [], bestaetigung: 'Ich bestätige …', ...over,
  }
}

function mein(over: Partial<ImMein> = {}): ImMein {
  return { fahrzeuge: [], persoenlich: [], offene_vorgaenge: [], meldungen: [], inventuren: [], hat_etwas: true, ...over }
}

describe('meinModell', () => {
  it('heisst «Mein Werkzeug», wenn kein Fahrzeug zugeteilt ist', () => {
    expect(kachelTitel(mein({ fahrzeuge: [fahrzeug()] }))).toBe('Mein Fahrzeug')
    expect(kachelTitel(mein({ persoenlich: [gegenstand()] }))).toBe('Mein Werkzeug')
  })

  it('stellt das Unterschreiben vor den Bestand', () => {
    expect(kachelText(mein({ fahrzeuge: [fahrzeug()], offene_vorgaenge: [vorgang()] })))
      .toBe('Übergabe bestätigen — bitte unterschreiben')
    expect(kachelText(mein({ offene_vorgaenge: [vorgang(), vorgang({ id: 'h-2', art: 'ruecknahme' })] })))
      .toBe('2 Vorgänge zum Unterschreiben')
    expect(kachelText(mein({ fahrzeuge: [fahrzeug()], persoenlich: [gegenstand(), gegenstand({ indirect_material_id: 'm-2' })] })))
      .toBe('Bus 3 (ZH 123) · 2 Werkzeuge bei dir')
  })

  it('eine Inventur steht an, nach dem Unterschreiben', () => {
    const inv = { id: 'c-1', ort_name: 'Bus 3', started_at: null, notiz: null, positionen: [], funde: [] }
    expect(kachelText(mein({ fahrzeuge: [fahrzeug()], inventuren: [inv] }))).toBe('Inventur ausfüllen: Bus 3')
    expect(kachelText(mein({ inventuren: [inv, { ...inv, id: 'c-2' }] }))).toBe('2 Inventuren ausfüllen')
    expect(stehtAn(mein({ inventuren: [inv] }))).toBe(true)
    expect(stehtAn(mein({ fahrzeuge: [fahrzeug()] }))).toBe(false)
  })

  it('zeigt MFK und Service, fällig ab dem Tag selbst', () => {
    const t = termine(fahrzeug({ mfk_faellig_am: '2026-12-09', service_faellig_am: '2027-01-15' }))
    expect(t.map(x => x.label)).toEqual(['MFK', 'Service'])
    expect(faellig('2026-12-09', '2026-12-09')).toBe(true)
    expect(faellig('2027-01-15', '2026-12-09')).toBe(false)
    expect(faellig(null, '2026-12-09')).toBe(false)
  })

  it('Menge nur bei Mengenartikeln, Nummern zusammengefasst', () => {
    expect(menge(gegenstand())).toBe('')
    expect(menge(gegenstand({ fuehrung: 'menge', menge: 5 }))).toBe('5 Stk.')
    expect(nummern(gegenstand({ seriennummer: 'SN1' }))).toBe('Nr. 7 · SN SN1')
  })
})
