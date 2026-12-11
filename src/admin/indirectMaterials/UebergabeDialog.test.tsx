// Vorgänge unter Operativ → Betriebsmaterial (docs/specs/indirect-materials.md §14.2,
// §14.3): Reiter mit Zahl, offener Vorgang wartet auf die App (erinnern, ohne
// Bestätigung abschliessen), Rücknahme anlegen, Annahme je Zeile nach der Bestätigung.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { queryClient } from '../../shared/queryClient'

const uebersicht = vi.fn()
vi.mock('../../api/admin/indirectMaterials', async (orig) => ({
  ...(await orig<typeof import('../../api/admin/indirectMaterials')>()),
  getImUebersicht: () => uebersicht(),
}))
const liste = vi.fn()
const vorschlag = vi.fn()
const anlegen = vi.fn()
const ohne = vi.fn()
const erinnern = vi.fn()
vi.mock('../../api/admin/indirectMaterialUebergaben', async (orig) => ({
  ...(await orig<typeof import('../../api/admin/indirectMaterialUebergaben')>()),
  getUebergaben: (f: unknown) => liste(f),
  getUebergabeVorschlag: (art: string, staffId: string, vehicleId: string | null) => vorschlag(art, staffId, vehicleId),
  legeUebergabeAn: (v: unknown) => anlegen(v),
  schliesseOhneBestaetigungAb: (id: string, grund: string) => ohne(id, grund),
  erinnereUebergabe: (id: string) => erinnern(id),
}))
const meldungen = vi.fn()
vi.mock('../../api/admin/indirectMaterialMeldungen', async (orig) => ({
  ...(await orig<typeof import('../../api/admin/indirectMaterialMeldungen')>()),
  getMeldungen: (s?: string) => meldungen(s),
}))

import BetriebsmaterialScreen from './BetriebsmaterialScreen'

const BUS = {
  id: 'v-1', name: 'Bus 3', kennzeichen: null, marke_modell: null, art: 'lieferwagen',
  staff_id: 's-1', staff_name: 'Marco', is_active: true, mfk_faellig_am: null,
  service_faellig_am: null, notiz: null, image_url: null, positionen: 1,
}
const DATEN = {
  materialien: [], fahrzeuge: [BUS], personen: [{ id: 's-1', name: 'Marco', is_active: true, kann_bestaetigen: true }],
  kategorien: [], naechste_inventar_nr: '1', offene_uebergaben: 1, offene_meldungen: 2, offene_inventuren: 0, termine: [],
}
const POS = {
  indirect_material_id: 'm-1', bezeichnung: 'Bohrhammer', kategorie: null, inventar_nr: '7', seriennummer: null,
  fuehrung: 'einzeln', zustand: 'ok', menge: 1, quelle: 'fahrzeug', ergebnis: 'zurueck', annahme: null, annahme_text: null,
}
const OFFEN = {
  id: 'h-1', art: 'ruecknahme', staff_id: 's-1', staff_name: 'Marco', vehicle_id: 'v-1', vehicle_name: 'Bus 3',
  positionen: [POS], km_stand: null, bemerkung: null, status: 'offen', bestaetigt_am: null, bestaetigt_art: null,
  bestaetigt_von: null, ohne_grund: null, hat_protokoll: false, hat_scan: false, fehlende: 0,
  fahrzeug_annahme: null, fahrzeug_annahme_text: null, person_kann_bestaetigen: true,
  created_by: 'k-1', created_at: '2026-12-09T10:00:00+00:00',
}
const stammsatz = vi.fn()

beforeEach(() => {
  queryClient.clear()
  uebersicht.mockReset().mockResolvedValue(DATEN)
  liste.mockReset().mockResolvedValue([])
  vorschlag.mockReset().mockResolvedValue([POS])
  anlegen.mockReset().mockResolvedValue(OFFEN)
  erinnern.mockReset().mockResolvedValue(OFFEN)
  meldungen.mockReset().mockResolvedValue([])
  ohne.mockReset().mockResolvedValue({ ...OFFEN, status: 'ohne_bestaetigung', ohne_grund: 'weg', hat_protokoll: true })
})

describe('Betriebsmaterial unter Operativ', () => {
  it('zeigt vier Reiter mit der Zahl des Offenen', async () => {
    render(<BetriebsmaterialScreen onStammsatz={stammsatz} />)
    expect((await screen.findByRole('button', { name: /^Übergaben/ })).textContent).toContain('1')
    expect(screen.getByRole('button', { name: /^Meldungen/ }).textContent).toContain('2')
    expect(screen.getByRole('button', { name: /^Inventur/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /^Termine/ }))
    expect(await screen.findByText(/Kein Termin erreicht/)).toBeTruthy()
  })

  it('hat einen Seitenkopf wie die übrigen Screens: Titel mit Beta, Reiter ohne Abzeichen', async () => {
    const { container } = render(<BetriebsmaterialScreen onStammsatz={stammsatz} />)
    await screen.findByRole('button', { name: /^Übergaben/ })
    const titel = container.querySelector('.admin-page-header .admin-page-title')
    expect(titel?.textContent).toMatch(/^Betriebsmaterial\s*Beta$/)
    expect(container.querySelector('.kpi-admin-tabs')?.textContent).not.toMatch(/Beta/)
  })

  it('ein offener Vorgang wartet auf die App: erinnern, dann ohne Bestätigung mit Grund abschliessen', async () => {
    liste.mockResolvedValue([OFFEN])
    render(<BetriebsmaterialScreen sprung="uebergaben" onStammsatz={stammsatz} />)
    fireEvent.click(await screen.findByText('Marco'))
    expect(screen.getByText('Wartet auf die Bestätigung von Marco in der App')).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Entwurf drucken' })).toBeNull()
    expect(screen.queryByLabelText(/Unterschrift/)).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Erneut erinnern' }))
    await waitFor(() => expect(erinnern).toHaveBeenCalledWith('h-1'))
    expect(await screen.findByText('Erinnerung geschickt.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Ohne Bestätigung abschliessen…' }))
    const knopf = screen.getByRole('button', { name: 'Ohne Bestätigung abschliessen' }) as HTMLButtonElement
    expect(knopf.disabled).toBe(true)
    fireEvent.change(screen.getByPlaceholderText('z.B. Person nicht mehr erreichbar'), { target: { value: 'weg' } })
    fireEvent.click(knopf)
    await waitFor(() => expect(ohne).toHaveBeenCalledWith('h-1', 'weg'))
    expect(await screen.findByRole('link', { name: 'Protokoll öffnen' })).toBeTruthy()
  })

  it('warnt, wenn die Person nicht bestätigen kann', async () => {
    liste.mockResolvedValue([{ ...OFFEN, person_kann_bestaetigen: false }])
    render(<BetriebsmaterialScreen onStammsatz={stammsatz} />)
    fireEvent.click(await screen.findByText('Marco'))
    expect(screen.getByText('Marco sieht Betriebsmaterial in der App nicht und kann nicht bestätigen.')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Erneut erinnern' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('zeigt nach der Bestätigung die Annahme je Zeile und die Meldungen daraus', async () => {
    const BESTAETIGT = {
      ...OFFEN, status: 'bestaetigt', bestaetigt_art: 'app', bestaetigt_am: '2026-12-10T08:00:00Z', hat_protokoll: true,
      fahrzeug_annahme: 'ok', positionen: [{ ...POS, annahme: 'mangel', annahme_text: 'war schon kaputt' }],
    }
    liste.mockResolvedValue([BESTAETIGT])
    meldungen.mockResolvedValue([{
      id: 'i-1', indirect_material_id: 'm-1', vehicle_id: null, handover_id: 'h-1', bezeichnung: 'Bohrhammer',
      inventar_nr: '7', staff_id: 's-1', staff_name: 'Marco', art: 'einwand', text: 'war schon kaputt', hat_foto: false,
      status: 'offen', buero_notiz: null, uebernommen_at: null, uebernommen_by: null, erledigt_by: null, erledigt_at: null,
      erledigt_notiz: null, ergebnis: null, zurueckgezogen_grund: null, created_by: null, created_at: '2026-12-10T08:00:00Z',
      updated_at: null,
    }])
    render(<BetriebsmaterialScreen onStammsatz={stammsatz} />)
    fireEvent.change(await screen.findByLabelText('Status'), { target: { value: 'alle' } })
    fireEvent.click(await screen.findByText('Marco'))
    expect(screen.getByText('Stimmt nicht: war schon kaputt')).toBeTruthy()
    expect(await screen.findByText('Meldungen aus der Bestätigung')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Zu den Meldungen →' }))
    expect(await screen.findByRole('button', { name: 'Übernehmen…' })).toBeTruthy()
  })

  it('legt eine Rücknahme an: Vorschlag mit Ergebnis je Zeile', async () => {
    render(<BetriebsmaterialScreen sprung="uebergaben:fahrzeug:v-1" onStammsatz={stammsatz} />)
    expect(await screen.findByRole('button', { name: 'Fahrzeug-Filter entfernen' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Zurücknehmen…' }))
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
