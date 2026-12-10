// Reine Hilfen zu Übergabe und Rücknahme (docs/specs/indirect-materials.md §7).
import { describe, expect, it } from 'vitest'
import type { ImStammsatz } from '../../api/admin/indirectMaterials'
import type { ImPosition, ImUebergabe } from '../../api/admin/indirectMaterialUebergaben'
import { abschlussText, annahmeText, filtereUebergaben, magazinAuswahl, magazinPosition, zuAnfrage } from './uebergabeModell'

function stueck(id: string, teil: Partial<ImStammsatz>): ImStammsatz {
  return {
    id, bezeichnung: id, kategorie: null, fuehrung: 'einzeln', inventar_nr: null, seriennummer: null,
    hersteller: null, typ: null, anschaffung_am: null, anschaffungswert: null, naechste_pruefung_am: null,
    zustand: 'ok', is_active: true, ausgeschieden_am: null, ausscheide_grund: null, notiz: null,
    image_url: null, orte: [], menge_gesamt: 0, ...teil,
  }
}

const VORGANG: ImUebergabe = {
  id: 'h-1', art: 'uebergabe', staff_id: 's-1', staff_name: 'Marco', vehicle_id: 'v-1', vehicle_name: 'Bus 3',
  positionen: [], km_stand: null, bemerkung: null, status: 'offen', bestaetigt_am: null, bestaetigt_art: null,
  bestaetigt_von: null, ohne_grund: null, hat_protokoll: false, hat_scan: false, fehlende: 0,
  fahrzeug_annahme: null, fahrzeug_annahme_text: null, person_kann_bestaetigen: true,
  created_by: 'k-1', created_at: '2026-12-09T10:00:00+00:00',
}

describe('uebergabeModell', () => {
  it('bietet aus dem Magazin nur Aktives mit Bestand an, das noch nicht in der Liste steht', () => {
    const magazin = [{ ort_art: 'magazin' as const, ort_id: null, ort_name: 'Magazin', menge: 3 }]
    const liste = [
      stueck('Akku', { orte: magazin }), stueck('Bohrer', { orte: magazin }),
      stueck('Alt', { orte: magazin, is_active: false }),
      stueck('Wagen', { orte: [{ ort_art: 'fahrzeug', ort_id: 'v-1', ort_name: 'Bus 3', menge: 1 }] }),
    ]
    const drin = [{ indirect_material_id: 'Bohrer', quelle: 'magazin' as const }]
    expect(magazinAuswahl(liste, drin).map(x => [x.s.id, x.verfuegbar])).toEqual([['Akku', 3]])
  })

  it('setzt bei der Rücknahme «zurück» als Vorgabe, bei der Übergabe kein Ergebnis', () => {
    const p: ImPosition = magazinPosition(stueck('Akku', { fuehrung: 'menge' }), 2)
    expect(zuAnfrage('ruecknahme', [p])[0].ergebnis).toBe('zurueck')
    expect(zuAnfrage('uebergabe', [{ ...p, ergebnis: 'fehlt' }])[0]).toEqual({
      indirect_material_id: 'Akku', menge: 2, quelle: 'magazin', ergebnis: null,
    })
    expect(magazinPosition(stueck('Hilti', {}), 5).menge).toBe(1)
  })

  it('beschreibt den Abschluss', () => {
    expect(abschlussText(VORGANG)).toBe('Wartet auf Bestätigung')
    expect(abschlussText({ ...VORGANG, status: 'ohne_bestaetigung', ohne_grund: 'nicht erreichbar' }))
      .toBe('Ohne Bestätigung: nicht erreichbar')
    expect(abschlussText({ ...VORGANG, status: 'bestaetigt', bestaetigt_art: 'papier' })).toBe('Bestätigt auf Papier')
  })

  it('filtert offen und sucht nach Person und Fahrzeug', () => {
    const liste = [VORGANG, { ...VORGANG, id: 'h-2', status: 'bestaetigt' as const, staff_name: 'Hans', vehicle_name: null }]
    expect(filtereUebergaben(liste, 'offen', '').map(v => v.id)).toEqual(['h-1'])
    expect(filtereUebergaben(liste, 'alle', 'hans').map(v => v.id)).toEqual(['h-2'])
    expect(filtereUebergaben(liste, 'alle', '', 'v-1').map(v => v.id)).toEqual(['h-1', 'h-2'])
    expect(filtereUebergaben(liste, 'alle', '', 'v-9')).toEqual([])
  })

  it('liest die Annahme je Zeile in Worten', () => {
    expect(annahmeText('uebergabe', 'fehlt')).toBe('Nicht erhalten')
    expect(annahmeText('uebergabe', 'mangel', 'Kratzer')).toBe('Mangel: Kratzer')
    expect(annahmeText('ruecknahme', 'ok')).toBe('Stimmt')
    expect(annahmeText('ruecknahme', 'mangel', 'war nie da')).toBe('Stimmt nicht: war nie da')
    expect(annahmeText('uebergabe', null)).toBe('')
  })
})
