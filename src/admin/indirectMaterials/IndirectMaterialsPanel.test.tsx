// Reiter «Indirect Materials» (docs/specs/indirect-materials.md §6): Liste,
// Umschalter, Anlegen mit erstem Standort, Foto per Strg+V, Direktsprung aufs Fahrzeug.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { queryClient } from '../../shared/queryClient'

const uebersicht = vi.fn()
const anlegen = vi.fn()
const bildHoch = vi.fn()
const fahrzeugDetail = vi.fn()
vi.mock('../../api/admin/indirectMaterials', async (orig) => ({
  ...(await orig<typeof import('../../api/admin/indirectMaterials')>()),
  getImUebersicht: () => uebersicht(),
  legeWerkzeugAn: (f: unknown) => anlegen(f),
  ladeImBildHoch: (b: string, id: string, f: File) => bildHoch(b, id, f),
  getFahrzeug: (id: string) => fahrzeugDetail(id),
}))

const uebergaben = vi.fn()
vi.mock('../../api/admin/indirectMaterialUebergaben', async (orig) => ({
  ...(await orig<typeof import('../../api/admin/indirectMaterialUebergaben')>()),
  getUebergaben: (f: unknown) => uebergaben(f),
}))

import IndirectMaterialsPanel from './IndirectMaterialsPanel'

const BUS = {
  id: 'v-1', name: 'Bus 3', kennzeichen: 'LU 1', marke_modell: 'VW Crafter', art: 'lieferwagen',
  staff_id: 's-1', staff_name: 'Marco', is_active: true, mfk_faellig_am: '2020-01-01',
  service_faellig_am: null, notiz: null, image_url: null, positionen: 1,
}
const HAMMER = {
  id: 'm-1', bezeichnung: 'Bohrhammer', kategorie: 'Elektrowerkzeug', fuehrung: 'einzeln',
  inventar_nr: '1', seriennummer: 'SN42', hersteller: 'Hilti', typ: null, anschaffung_am: null,
  anschaffungswert: null, naechste_pruefung_am: null, zustand: 'ok', is_active: true,
  ausgeschieden_am: null, ausscheide_grund: null, notiz: null, image_url: null,
  orte: [{ ort_art: 'fahrzeug', ort_id: 'v-1', ort_name: 'Bus 3', menge: 1 }], menge_gesamt: 1,
}
const DATEN = {
  materialien: [HAMMER], fahrzeuge: [BUS], personen: [{ id: 's-1', name: 'Marco', is_active: true }],
  kategorien: ['Elektrowerkzeug', 'Handwerkzeug'], naechste_inventar_nr: '2', offene_uebergaben: 0,
  offene_meldungen: 0, offene_inventuren: 1, termine: [{ art: 'mfk', datum: '2020-01-01', vehicle_id: 'v-1', indirect_material_id: null, name: 'Bus 3' }],
}

beforeEach(() => {
  queryClient.clear()
  uebersicht.mockReset().mockResolvedValue(DATEN)
  anlegen.mockReset().mockResolvedValue({ ...HAMMER, id: 'm-neu' })
  bildHoch.mockReset().mockResolvedValue('https://x/bild.jpg')
  fahrzeugDetail.mockReset().mockResolvedValue({ fahrzeug: BUS, an_bord: [], bewegungen: [], dateien: [] })
  uebergaben.mockReset().mockResolvedValue([])
})

describe('IndirectMaterialsPanel', () => {
  it('zeigt das Werkzeug mit Standort und schaltet auf Fahrzeuge um', async () => {
    render(<IndirectMaterialsPanel />)
    expect(await screen.findByText('Bohrhammer')).toBeTruthy()
    expect(screen.getAllByText('Bus 3').length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('tab', { name: 'Fahrzeuge' }))
    expect(await screen.findByText('VW Crafter')).toBeTruthy()
    expect(screen.getByText('MFK 01.01.2020').className).toBe('im-faellig-vorbei')
  })

  it('legt ein Stück am gewählten Ort an und lädt das eingefügte Foto danach hoch', async () => {
    render(<IndirectMaterialsPanel />)
    await screen.findByText('Bohrhammer')
    fireEvent.click(screen.getByRole('button', { name: '+ Neues Werkzeug' }))
    const bezeichnung = document.querySelector<HTMLInputElement>('#im-werkzeug-form input')!
    fireEvent.change(bezeichnung, { target: { value: 'Akkuschrauber' } })
    fireEvent.change(screen.getByLabelText('Erster Standort'), { target: { value: 'fahrzeug:v-1' } })

    // Strg+V: ein Bild aus der Zwischenablage landet im Dialog.
    const bild = new File(['x'], 'bild.png', { type: 'image/png' })
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:vorschau')
    const paste = new Event('paste', { bubbles: true, cancelable: true }) as Event & { clipboardData: unknown }
    paste.clipboardData = { items: [{ type: 'image/png', getAsFile: () => bild }] }
    act(() => { document.dispatchEvent(paste) })
    expect(await screen.findByRole('button', { name: 'Entfernen' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(bildHoch).toHaveBeenCalled())
    expect(anlegen).toHaveBeenCalledWith(expect.objectContaining({
      bezeichnung: 'Akkuschrauber', fuehrung: 'einzeln', menge: 1, ort_art: 'fahrzeug', ort_id: 'v-1',
      inventar_nr: '2',
    }))
    expect(bildHoch).toHaveBeenCalledWith('werkzeug', 'm-neu', bild)
  })

  it('öffnet beim Direktsprung das Fahrzeug und meldet den Sprung als verbraucht', async () => {
    const verbraucht = vi.fn()
    render(<IndirectMaterialsPanel sprung="fahrzeug:v-1" onConsumed={verbraucht} />)
    expect(await screen.findByRole('button', { name: 'Speichern' })).toBeTruthy()
    expect(screen.getByDisplayValue('Bus 3')).toBeTruthy()
    await waitFor(() => expect(fahrzeugDetail).toHaveBeenCalledWith('v-1'))
    expect(verbraucht).toHaveBeenCalled()
  })
})
