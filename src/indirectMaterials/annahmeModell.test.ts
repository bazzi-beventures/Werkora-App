import { describe, expect, it } from 'vitest'
import type { MeinVorgang } from '../api/indirectMaterialsMein'
import {
  FAHRZEUG, alleOk, anfrage, bestaetigungssatz, offeneZeilen, optionen, schluessel, vollstaendig,
} from './annahmeModell'

// docs/specs/indirect-materials.md §14.4: Annahme je Zeile, Fahrzeug zuerst; Spiegel von
// services/indirect_material_uebergabe.pruefe_annahme und bestaetigungssatz.

const POS = {
  indirect_material_id: 'm-1', bezeichnung: 'Bohrhammer', kategorie: null, inventar_nr: '7', seriennummer: null,
  fuehrung: 'einzeln' as const, menge: 1, quelle: 'fahrzeug' as const, ergebnis: null,
}
const V: MeinVorgang = {
  id: 'h-1', art: 'uebergabe', created_at: null, vehicle_id: 'v-1', vehicle_name: 'Bus 3', km_stand: null,
  bemerkung: null, bestaetigung: 'Ich bestätige.',
  positionen: [POS, { ...POS, indirect_material_id: 'm-2', bezeichnung: 'Akku', quelle: 'magazin' }],
}

describe('annahmeModell', () => {
  it('Fahrzeug zuerst, dann je Stück und Herkunft', () => {
    expect(schluessel(V)).toEqual([FAHRZEUG, 'm-1:fahrzeug', 'm-2:magazin'])
    expect(schluessel({ ...V, vehicle_id: null })).toEqual(['m-1:fahrzeug', 'm-2:magazin'])
  })

  it('erlaubt je Art und Zeile die richtigen Antworten', () => {
    expect(optionen('uebergabe', false).map(o => o.wert)).toEqual(['ok', 'mangel', 'fehlt'])
    expect(optionen('uebergabe', true).map(o => o.wert)).toEqual(['ok', 'mangel'])
    expect(optionen('ruecknahme', false).map(o => o.label)).toEqual(['Stimmt', 'Stimmt nicht'])
  })

  it('«Alle in Ordnung» setzt nur offene Zeilen; vollständig erst mit Text beim Mangel', () => {
    const a = alleOk(V, { 'm-1:fahrzeug': { annahme: 'mangel', text: '' } })
    expect(a[FAHRZEUG]).toEqual({ annahme: 'ok', text: null })
    expect(a['m-1:fahrzeug']?.annahme).toBe('mangel')
    expect(vollstaendig(V, a)).toBe(false)
    expect(offeneZeilen(V, a)).toBe(1)
    expect(vollstaendig(V, { ...a, 'm-1:fahrzeug': { annahme: 'mangel', text: 'Kabel' } })).toBe(true)
    expect(vollstaendig(V, {})).toBe(false)
  })

  it('ergänzt den Satz wie der Server', () => {
    const a = alleOk(V, {})
    expect(bestaetigungssatz(V, a)).toBe('Ich bestätige.')
    expect(bestaetigungssatz(V, { ...a, 'm-2:magazin': { annahme: 'fehlt', text: null }, [FAHRZEUG]: { annahme: 'mangel', text: 'Delle' } }))
      .toBe('Ich bestätige. Ausgenommen sind die als «nicht erhalten» vermerkten Positionen. Mängel sind je Position vermerkt.')
    expect(bestaetigungssatz({ ...V, art: 'ruecknahme' }, { ...a, 'm-1:fahrzeug': { annahme: 'mangel', text: 'x' } }))
      .toBe('Ich bestätige. Wo ich widerspreche, ist es je Position vermerkt.')
  })

  it('baut die Anfrage mit bereinigtem Text', () => {
    const a = { ...alleOk(V, {}), 'm-1:fahrzeug': { annahme: 'mangel' as const, text: '  Kabel ab ' } }
    expect(anfrage(V, a)).toEqual({
      fahrzeug: { annahme: 'ok', text: null },
      positionen: [
        { indirect_material_id: 'm-1', quelle: 'fahrzeug', annahme: 'mangel', text: 'Kabel ab' },
        { indirect_material_id: 'm-2', quelle: 'magazin', annahme: 'ok', text: null },
      ],
    })
    expect(anfrage({ ...V, vehicle_id: null }, a).fahrzeug).toBeNull()
  })
})
