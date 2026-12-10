import { describe, expect, it } from 'vitest'
import type { ImMein, MeinFahrzeug, MeinGegenstand, MeinVorgang } from '../api/indirectMaterialsMein'
import {
  aenderbar, artWaehlbar, bueroNachricht, faellig, gemeldetText, hinweisVorgang, kachelText, kachelTitel, menge,
  merkeSpaeter, nachMeldenText, nummern, schrittIndex, schrittSatz, spaeterGewaehlt, stehtAn, termine,
} from './meinModell'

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
    zustand: 'ok', menge: 1, image_url: null, gemeldet: null, meldung_id: null, meldung_status: null, ...over,
  }
}

function vorgang(over: Partial<MeinVorgang> = {}): MeinVorgang {
  return {
    id: 'h-1', art: 'uebergabe', created_at: null, vehicle_id: null, vehicle_name: null, km_stand: null, bemerkung: null,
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

describe('Meldungen und Hinweis (§14.3, §14.5)', () => {
  it('zeigt am Gegenstand den Schritt', () => {
    expect(gemeldetText(gegenstand({ gemeldet: 'defekt', meldung_status: 'offen' }))).toBe('Defekt gemeldet')
    expect(gemeldetText(gegenstand({ gemeldet: 'defekt', meldung_status: 'in_arbeit' }))).toBe('Defekt · in Arbeit')
    expect(gemeldetText(gegenstand({ gemeldet: 'verloren' }))).toBe('Verloren gemeldet')
    expect(gemeldetText(gegenstand())).toBe('')
  })

  it('beschreibt jeden Schritt und wann Ändern geht', () => {
    const m = { status: 'offen' as const, uebernommen_at: null, ergebnis: null, zurueckgezogen_grund: null }
    expect(schrittSatz(m)).toBe('Das Büro sieht deine Meldung und meldet sich.')
    expect(schrittSatz({ ...m, status: 'erledigt', ergebnis: 'gefunden' })).toBe('Wiedergefunden')
    expect(schrittSatz({ ...m, status: 'zurueckgezogen', zurueckgezogen_grund: 'geht wieder' })).toBe('Zurückgezogen: geht wieder')
    expect(schrittIndex('in_arbeit')).toBe(1)
    expect(aenderbar({ status: 'offen' })).toBe(true)
    expect(aenderbar({ status: 'in_arbeit' })).toBe(false)
    expect(bueroNachricht({ status: 'erledigt', buero_notiz: 'a', erledigt_notiz: 'b' })).toBe('b')
    expect(bueroNachricht({ status: 'offen', buero_notiz: 'a', erledigt_notiz: null })).toBeNull()
    expect(artWaehlbar({ art: 'defekt', vehicle_id: null })).toBe(true)
    expect(artWaehlbar({ art: 'mangel', vehicle_id: null })).toBe(false)
    expect(artWaehlbar({ art: 'defekt', vehicle_id: 'v-1' })).toBe(false)
    expect(nachMeldenText('verloren')).not.toContain('defektes Gerät')
  })

  it('poppt nur online, nicht aus dem Lesepaket und nicht nach «Später» auf', () => {
    const m = mein({ offene_vorgaenge: [vorgang(), vorgang({ id: 'h-2' })] })
    expect(hinweisVorgang(m, true, false, new Set())?.id).toBe('h-1')
    expect(hinweisVorgang(m, true, false, new Set(['h-1']))?.id).toBe('h-2')
    expect(hinweisVorgang(m, false, false, new Set())).toBeNull()
    expect(hinweisVorgang(m, true, true, new Set())).toBeNull()
    const speicher = new Map<string, string>()
    const s = { getItem: (k: string) => speicher.get(k) ?? null, setItem: (k: string, v: string) => { speicher.set(k, v) } }
    merkeSpaeter('h-1', s)
    expect([...spaeterGewaehlt(s)]).toEqual(['h-1'])
  })
})
