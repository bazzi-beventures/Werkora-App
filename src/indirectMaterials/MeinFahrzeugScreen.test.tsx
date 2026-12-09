import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { UserInfo } from '../api/auth'
import { ApiError } from '../api/client'
import { bestaetigeInDerApp, erfasseMeineInventur, getMein, melde, type ImMein } from '../api/indirectMaterialsMein'
import { loadOfflinePackage, rememberIndirectMaterials } from '../api/offlineStore'
import MeinFahrzeugScreen from './MeinFahrzeugScreen'
import { MeinFahrzeugKachel } from './MeinFahrzeugKachel'

// docs/specs/indirect-materials.md §8: lesen, bestätigen, melden; offline aus dem
// Lesepaket mit Stand-Badge, Bestätigen und Melden gesperrt statt abgelehnt.

vi.mock('../api/indirectMaterialsMein', () => ({
  getMein: vi.fn(),
  bestaetigeInDerApp: vi.fn(),
  melde: vi.fn(),
  erfasseMeineInventur: vi.fn(),
}))

const USER = {
  authorized_user_id: 'u-1', display_name: 'Hans', role: 'user', tenant_id: 't-1',
  enabled_modules: ['inventory'], feature_flags: { indirect_materials: { enabled: true } },
} as unknown as UserInfo

const MEIN: ImMein = {
  fahrzeuge: [{
    id: 'v-1', name: 'Bus 3', kennzeichen: 'ZH 123', marke_modell: 'VW Crafter', art: 'lieferwagen',
    mfk_faellig_am: '2020-01-01', service_faellig_am: null, image_url: null,
    an_bord: [{
      indirect_material_id: 'm-1', bezeichnung: 'Bohrhammer', kategorie: null, fuehrung: 'einzeln',
      inventar_nr: '7', seriennummer: null, hersteller: null, typ: null, naechste_pruefung_am: null,
      zustand: 'ok', menge: 1, image_url: null, gemeldet: null,
    }],
  }],
  persoenlich: [],
  offene_vorgaenge: [{
    id: 'h-1', art: 'uebergabe', created_at: '2026-12-09T10:00:00Z', vehicle_name: 'Bus 3 (ZH 123)',
    km_stand: null, bemerkung: null, bestaetigung: 'Ich bestätige, die aufgeführten Gegenstände erhalten zu haben.',
    positionen: [{ indirect_material_id: 'm-1', bezeichnung: 'Bohrhammer', kategorie: null, inventar_nr: '7',
      seriennummer: null, fuehrung: 'einzeln', menge: 1, quelle: 'fahrzeug', ergebnis: null }],
  }],
  meldungen: [],
  inventuren: [],
  hat_etwas: true,
}

const INVENTUR: ImMein['inventuren'][number] = {
  id: 'c-1', ort_name: 'Bus 3 (ZH 123)', started_at: '2026-12-09T08:00:00Z', notiz: null,
  positionen: [
    { id: 'p-1', indirect_material_id: 'm-1', bezeichnung: 'Laser', kategorie: null, inventar_nr: '9',
      seriennummer: null, fuehrung: 'einzeln', soll_menge: 1, ist_menge: null, befund: null, notiz: null },
    { id: 'p-2', indirect_material_id: 'm-2', bezeichnung: 'Bitset', kategorie: null, inventar_nr: null,
      seriennummer: null, fuehrung: 'menge', soll_menge: 5, ist_menge: null, befund: null, notiz: null },
  ],
  funde: [],
}

function setOnline(v: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => v })
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  setOnline(true)
})
afterEach(() => setOnline(true))

describe('MeinFahrzeugScreen', () => {
  it('zeigt Fahrzeug, fällige MFK, Liste an Bord und den offenen Vorgang', async () => {
    vi.mocked(getMein).mockResolvedValue(MEIN)
    render(<MeinFahrzeugScreen user={USER} onBack={vi.fn()} />)
    expect(await screen.findByText('Bus 3 (ZH 123)')).toBeTruthy()
    expect(screen.getByText(/MFK: .* — fällig/)).toBeTruthy()
    expect(screen.getAllByText('Bohrhammer').length).toBe(2)
    expect(screen.getByText(/erhalten zu haben/)).toBeTruthy()
    // Jede erfolgreiche Antwort geht ins Lesepaket.
    expect(loadOfflinePackage('u-1')?.indirectMaterials?.fahrzeuge[0].name).toBe('Bus 3')
  })

  it('offline: Stand aus dem Lesepaket, Unterschreiben und Melden gesperrt', async () => {
    rememberIndirectMaterials('u-1', MEIN, new Date('2026-12-09T06:30:00Z'))
    setOnline(false)
    vi.mocked(getMein).mockRejectedValue(new ApiError(0, 'offline'))
    render(<MeinFahrzeugScreen user={USER} onBack={vi.fn()} />)
    expect(await screen.findByText(/Offline — Stand/)).toBeTruthy()
    expect(screen.getByText('Unterschreiben geht nur mit Verbindung.')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Melden' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('ohne Netz und ohne Lesepaket ist es ein Fehler, nie ein leerer Normalzustand', async () => {
    vi.mocked(getMein).mockRejectedValue(new ApiError(0, 'offline'))
    render(<MeinFahrzeugScreen user={USER} onBack={vi.fn()} />)
    await waitFor(() => expect(screen.queryByText('Laden…')).toBeNull())
    expect(screen.queryByText(/kein Fahrzeug und kein Werkzeug/)).toBeNull()
  })

  it('meldet «defekt» mit Text', async () => {
    vi.mocked(getMein).mockResolvedValue({ ...MEIN, offene_vorgaenge: [] })
    vi.mocked(melde).mockResolvedValue({} as never)
    render(<MeinFahrzeugScreen user={USER} onBack={vi.fn()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Melden' }))
    const alle = screen.getAllByRole('button', { name: 'Melden' })
    const senden = alle[alle.length - 1] as HTMLButtonElement
    expect(senden.disabled).toBe(true) // «defekt» braucht einen Text
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Kabel ab' } })
    fireEvent.click(senden)
    await waitFor(() => expect(melde).toHaveBeenCalledWith('m-1', 'defekt', 'Kabel ab', null))
    expect(await screen.findByText(/Gemeldet/)).toBeTruthy()
  })

  it('Bestätigen braucht eine Unterschrift', async () => {
    vi.mocked(getMein).mockResolvedValue(MEIN)
    render(<MeinFahrzeugScreen user={USER} onBack={vi.fn()} />)
    const knopf = await screen.findByRole('button', { name: 'Bestätigen' }) as HTMLButtonElement
    expect(knopf.disabled).toBe(true)
    expect(bestaetigeInDerApp).not.toHaveBeenCalled()
  })
})

describe('Inventur in der App', () => {
  it('reicht erst ein, wenn jede Zeile gezählt ist, und schickt Befund und Ist-Menge', async () => {
    vi.mocked(getMein).mockResolvedValue({ ...MEIN, offene_vorgaenge: [], inventuren: [INVENTUR] })
    vi.mocked(erfasseMeineInventur).mockResolvedValue({ id: 'c-1', status: 'eingereicht' })
    render(<MeinFahrzeugScreen user={USER} onBack={vi.fn()} />)
    const einreichen = await screen.findByRole('button', { name: 'Noch 2 offen' }) as HTMLButtonElement
    expect(einreichen.disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Fehlt' }))
    fireEvent.change(screen.getByLabelText('Ist Bitset'), { target: { value: '3' } })
    fireEvent.click(screen.getByRole('button', { name: 'Einreichen' }))
    await waitFor(() => expect(erfasseMeineInventur).toHaveBeenCalledWith('c-1', {
      positionen: [
        { id: 'p-1', befund: 'fehlt', ist_menge: null, notiz: null },
        { id: 'p-2', befund: null, ist_menge: 3, notiz: null },
      ],
      funde: [],
      einreichen: true,
    }))
    expect(await screen.findByText(/Eingereicht/)).toBeTruthy()
  })

  it('offline gesperrt, nicht abgelehnt', async () => {
    const mit = { ...MEIN, offene_vorgaenge: [], inventuren: [INVENTUR] }
    rememberIndirectMaterials('u-1', mit, new Date('2026-12-09T06:30:00Z'))
    setOnline(false)
    vi.mocked(getMein).mockRejectedValue(new ApiError(0, 'offline'))
    render(<MeinFahrzeugScreen user={USER} onBack={vi.fn()} />)
    expect(await screen.findByText('Inventur speichern geht nur mit Verbindung.')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Fehlt' }) as HTMLButtonElement).disabled).toBe(true)
    expect(erfasseMeineInventur).not.toHaveBeenCalled()
  })

  it('ein Lesepaket von vor Phase 4 hat keine Inventuren und bricht nicht', async () => {
    const alt = { ...MEIN } as Partial<ImMein>
    delete alt.inventuren
    localStorage.clear()
    rememberIndirectMaterials('u-1', alt as ImMein, new Date('2026-12-09T06:30:00Z'))
    expect(loadOfflinePackage('u-1')?.indirectMaterials?.inventuren).toEqual([])
  })
})

describe('MeinFahrzeugKachel', () => {
  it('erscheint nur mit Zuteilung oder offener Bestätigung', async () => {
    vi.mocked(getMein).mockResolvedValue({ ...MEIN, fahrzeuge: [], offene_vorgaenge: [], hat_etwas: false })
    const { container } = render(<MeinFahrzeugKachel user={USER} onOpen={vi.fn()} />)
    await waitFor(() => expect(getMein).toHaveBeenCalled())
    expect(container.textContent).toBe('')
  })

  it('zeigt die offene Übergabe und öffnet den Screen', async () => {
    vi.mocked(getMein).mockResolvedValue(MEIN)
    const onOpen = vi.fn()
    render(<MeinFahrzeugKachel user={USER} onOpen={onOpen} />)
    fireEvent.click(await screen.findByText('Übergabe bestätigen — bitte unterschreiben'))
    expect(onOpen).toHaveBeenCalled()
  })

  it('ein Serverfehler bleibt ein Fehler', async () => {
    vi.mocked(getMein).mockRejectedValue(new ApiError(403, 'feature_disabled'))
    const { container } = render(<MeinFahrzeugKachel user={USER} onOpen={vi.fn()} />)
    await waitFor(() => expect(getMein).toHaveBeenCalled())
    expect(container.textContent).toBe('')
  })
})
