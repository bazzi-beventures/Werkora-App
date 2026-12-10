// Fahrzeuginventur im Büro (docs/specs/indirect-materials.md §9, §14.2): Reiter «Inventur»
// und «Termine» unter Operativ → Betriebsmaterial, Starten mit der Person am Fahrzeug als
// Zähler, Entscheide je Abweichung und Abschluss mit allen Entscheiden (auch den Vorschlägen).
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { queryClient } from '../../shared/queryClient'
import type { ImInventurDetail } from '../../api/admin/indirectMaterialInventuren'
import { alleEntscheide, standText } from './inventurBueroModell'

const uebersicht = vi.fn()
vi.mock('../../api/admin/indirectMaterials', async (orig) => ({
  ...(await orig<typeof import('../../api/admin/indirectMaterials')>()),
  getImUebersicht: () => uebersicht(),
}))
const inventuren = vi.fn()
const inventur = vi.fn()
const starten = vi.fn()
const abschliessen = vi.fn()
vi.mock('../../api/admin/indirectMaterialInventuren', async (orig) => ({
  ...(await orig<typeof import('../../api/admin/indirectMaterialInventuren')>()),
  getInventuren: () => inventuren(),
  getInventur: (id: string) => inventur(id),
  starteInventur: (b: unknown) => starten(b),
  schliesseInventurAb: (id: string, e: unknown) => abschliessen(id, e),
}))

import BetriebsmaterialScreen from './BetriebsmaterialScreen'

const BUS = {
  id: 'v-1', name: 'Bus 3', kennzeichen: null, marke_modell: null, art: 'lieferwagen', staff_id: 's-1',
  staff_name: 'Marco', is_active: true, mfk_faellig_am: '2020-01-01', service_faellig_am: null, notiz: null,
  image_url: null, positionen: 2,
}
const DATEN = {
  materialien: [], fahrzeuge: [BUS], personen: [{ id: 's-1', name: 'Marco', is_active: true, kann_bestaetigen: true }],
  kategorien: [], naechste_inventar_nr: '1', offene_uebergaben: 0, offene_meldungen: 0, offene_inventuren: 1,
  termine: [{ art: 'mfk', datum: '2020-01-01', vehicle_id: 'v-1', indirect_material_id: null, name: 'Bus 3' }],
}
const KOPF = {
  id: 'c-1', vehicle_id: 'v-1', staff_id: null, assigned_staff_id: 's-1', assigned_name: 'Marco',
  status: 'eingereicht', ausloeser: 'hand', notiz: null, ort_art: 'fahrzeug', ort_name: 'Bus 3',
  started_at: '2026-12-09T08:00:00Z', started_by: 'k-1', eingereicht_at: '2026-12-09T09:00:00Z',
  eingereicht_by: 'k-2', closed_at: null, closed_by: null, zeilen: 2, gezaehlt: 2, abweichungen: 2,
} as const
const POS = {
  count_id: 'c-1', kategorie: null, inventar_nr: null, seriennummer: null, notiz: null, entscheid: null, sort: 1,
}
const DETAIL = {
  inventur: KOPF,
  positionen: [
    { ...POS, id: 'p-1', indirect_material_id: 'm-1', bezeichnung: 'Laser', fuehrung: 'einzeln', soll_menge: 1,
      ist_menge: 0, befund: 'fehlt', abweichung: 'fehlt', differenz: 1,
      entscheide: ['bleibt', 'verloren', 'gestohlen', 'entsorgt'] },
    { ...POS, id: 'p-2', indirect_material_id: null, bezeichnung: 'Leiter', fuehrung: 'einzeln', soll_menge: 0,
      ist_menge: 1, befund: 'fund', abweichung: 'fund', differenz: 1, entscheide: ['aufnehmen', 'verwerfen'] },
  ],
} as unknown as ImInventurDetail

beforeEach(() => {
  queryClient.clear()
  uebersicht.mockReset().mockResolvedValue(DATEN)
  inventuren.mockReset().mockResolvedValue([KOPF])
  inventur.mockReset().mockResolvedValue(DETAIL)
  starten.mockReset().mockResolvedValue(DETAIL)
  abschliessen.mockReset().mockResolvedValue({ ...DETAIL, inventur: { ...KOPF, status: 'abgeschlossen' } })
})

describe('Inventur im Büro', () => {
  it('zeigt laufende Inventuren und die Termine je mit Zahl am Reiter; ein Termin springt in den Stammsatz', async () => {
    const stammsatz = vi.fn()
    render(<BetriebsmaterialScreen sprung="inventuren" onStammsatz={stammsatz} />)
    expect(await screen.findByText('2 von 2 gezählt · 2 Abweichungen')).toBeTruthy()
    expect(screen.getByRole('button', { name: /^Inventur\s*1/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /^Termine/ }))
    expect(await screen.findByText('Erreichte Termine')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Bus 3' }))
    expect(stammsatz).toHaveBeenCalledWith('fahrzeuge:v-1')
  })

  it('startet mit der Person am Fahrzeug als Zähler', async () => {
    render(<BetriebsmaterialScreen sprung="inventuren" onStammsatz={vi.fn()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Inventur starten…' }))
    fireEvent.change(screen.getByLabelText('Ort *'), { target: { value: 'fahrzeug:v-1' } })
    expect((screen.getByLabelText('Wer zählt') as HTMLSelectElement).value).toBe('s-1')
    fireEvent.click(screen.getByRole('button', { name: 'Starten' }))
    await waitFor(() => expect(starten).toHaveBeenCalledWith({
      ort_art: 'fahrzeug', ort_id: 'v-1', assigned_staff_id: 's-1', notiz: null,
    }))
  })

  it('schliesst mit gewähltem Entscheid und den Vorschlägen ab', async () => {
    render(<BetriebsmaterialScreen sprung="inventuren" onStammsatz={vi.fn()} />)
    fireEvent.click(await screen.findByText('2 von 2 gezählt · 2 Abweichungen'))
    fireEvent.change(await screen.findByLabelText('Entscheid Laser'), { target: { value: 'verloren' } })
    fireEvent.click(screen.getByRole('button', { name: 'Abschliessen und buchen' }))
    await waitFor(() => expect(abschliessen).toHaveBeenCalledWith('c-1', { 'p-1': 'verloren', 'p-2': 'aufnehmen' }))
  })
})

describe('inventurBueroModell', () => {
  it('nimmt ohne Wahl den Vorschlag', () => {
    expect(alleEntscheide(DETAIL.positionen, {})).toEqual({ 'p-1': 'bleibt', 'p-2': 'aufnehmen' })
    expect(standText({ zeilen: 3, gezaehlt: 1, abweichungen: 0 })).toBe('1 von 3 gezählt')
  })
})
