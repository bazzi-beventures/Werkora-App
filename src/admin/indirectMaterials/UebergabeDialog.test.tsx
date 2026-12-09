// Übergabe und Rücknahme in der Oberfläche (docs/specs/indirect-materials.md §7):
// Zahl am Umschalter, Rücknahme vom Fahrzeug aus, Abschluss ohne Bestätigung.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { queryClient } from '../../shared/queryClient'

const uebersicht = vi.fn()
const fahrzeugDetail = vi.fn()
vi.mock('../../api/admin/indirectMaterials', async (orig) => ({
  ...(await orig<typeof import('../../api/admin/indirectMaterials')>()),
  getImUebersicht: () => uebersicht(),
  getFahrzeug: (id: string) => fahrzeugDetail(id),
}))
const liste = vi.fn()
const vorschlag = vi.fn()
const anlegen = vi.fn()
const ohne = vi.fn()
vi.mock('../../api/admin/indirectMaterialUebergaben', async (orig) => ({
  ...(await orig<typeof import('../../api/admin/indirectMaterialUebergaben')>()),
  getUebergaben: (f: unknown) => liste(f),
  getUebergabeVorschlag: (art: string, staffId: string, vehicleId: string | null) => vorschlag(art, staffId, vehicleId),
  legeUebergabeAn: (v: unknown) => anlegen(v),
  schliesseOhneBestaetigungAb: (id: string, grund: string) => ohne(id, grund),
}))

import IndirectMaterialsPanel from './IndirectMaterialsPanel'

const BUS = {
  id: 'v-1', name: 'Bus 3', kennzeichen: null, marke_modell: null, art: 'lieferwagen',
  staff_id: 's-1', staff_name: 'Marco', is_active: true, mfk_faellig_am: null,
  service_faellig_am: null, notiz: null, image_url: null, positionen: 1,
}
const DATEN = {
  materialien: [], fahrzeuge: [BUS], personen: [{ id: 's-1', name: 'Marco', is_active: true }],
  kategorien: [], naechste_inventar_nr: '1', offene_uebergaben: 1, offene_meldungen: 0, offene_inventuren: 0, termine: [],
}
const POS = {
  indirect_material_id: 'm-1', bezeichnung: 'Bohrhammer', kategorie: null, inventar_nr: '7', seriennummer: null,
  fuehrung: 'einzeln', zustand: 'ok', menge: 1, quelle: 'fahrzeug', ergebnis: 'zurueck',
}
const OFFEN = {
  id: 'h-1', art: 'ruecknahme', staff_id: 's-1', staff_name: 'Marco', vehicle_id: 'v-1', vehicle_name: 'Bus 3',
  positionen: [POS], km_stand: null, bemerkung: null, status: 'offen', bestaetigt_am: null, bestaetigt_art: null,
  bestaetigt_von: null, ohne_grund: null, hat_protokoll: true, hat_scan: false, fehlende: 0,
  created_by: 'k-1', created_at: '2026-12-09T10:00:00+00:00',
}

beforeEach(() => {
  queryClient.clear()
  uebersicht.mockReset().mockResolvedValue(DATEN)
  fahrzeugDetail.mockReset().mockResolvedValue({ fahrzeug: BUS, an_bord: [], bewegungen: [], dateien: [] })
  liste.mockReset().mockResolvedValue([])
  vorschlag.mockReset().mockResolvedValue([POS])
  anlegen.mockReset().mockResolvedValue(OFFEN)
  ohne.mockReset().mockResolvedValue({ ...OFFEN, status: 'ohne_bestaetigung', ohne_grund: 'weg', hat_protokoll: true })
})

describe('Übergabe und Rücknahme', () => {
  it('zeigt offene Vorgänge als Zahl und schliesst einen ohne Bestätigung mit Grund ab', async () => {
    liste.mockResolvedValue([OFFEN])
    render(<IndirectMaterialsPanel sprung="uebergaben" />)
    expect(await screen.findByLabelText('1 offen')).toBeTruthy()
    fireEvent.click(await screen.findByText('Marco'))
    expect(screen.getByRole('link', { name: 'Entwurf drucken' })).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: 'Ohne Bestätigung' }))
    const knopf = screen.getByRole('button', { name: 'Abschliessen und buchen' }) as HTMLButtonElement
    expect(knopf.disabled).toBe(true)
    fireEvent.change(screen.getByPlaceholderText('z.B. Person nicht mehr erreichbar'), { target: { value: 'weg' } })
    fireEvent.click(knopf)
    await waitFor(() => expect(ohne).toHaveBeenCalledWith('h-1', 'weg'))
    expect(await screen.findByRole('link', { name: 'Protokoll öffnen' })).toBeTruthy()
  })

  it('nimmt vom Fahrzeug aus zurück: Person nur lesend, Vorschlag mit Ergebnis je Zeile', async () => {
    render(<IndirectMaterialsPanel sprung="fahrzeug:v-1" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Zurücknehmen…' }))
    expect(screen.queryByLabelText('Verantwortliche Person')).toBeNull()

    const ergebnis = await screen.findByLabelText('Ergebnis Bohrhammer')
    await waitFor(() => expect(vorschlag).toHaveBeenCalledWith('ruecknahme', 's-1', 'v-1'))
    fireEvent.change(ergebnis, { target: { value: 'fehlt' } })
    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }))
    await waitFor(() => expect(anlegen).toHaveBeenCalledWith(expect.objectContaining({
      art: 'ruecknahme', staff_id: 's-1', vehicle_id: 'v-1',
      positionen: [{ indirect_material_id: 'm-1', menge: 1, quelle: 'fahrzeug', ergebnis: 'fehlt' }],
    })))
    expect(await screen.findByRole('dialog', { name: 'Rücknahme' })).toBeTruthy()
  })
})
