import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { UserInfo } from '../api/auth'
import { ApiError } from '../api/client'
import {
  bestaetigeInDerApp, erfasseMeineInventur, getMein, melde, zieheMeldungZurueck, type ImMein, type MeineMeldung,
} from '../api/indirectMaterialsMein'
import { loadOfflinePackage, rememberIndirectMaterials } from '../api/offlineStore'
import MeinFahrzeugScreen from './MeinFahrzeugScreen'
import { MeinFahrzeugKachel } from './MeinFahrzeugKachel'

// docs/specs/indirect-materials.md §8, §14: lesen, Zeile für Zeile annehmen und bestätigen,
// melden (auch am Fahrzeug), «Meine Meldungen» mit Schritten; offline aus dem Lesepaket mit
// Stand-Badge, Bestätigen und Melden gesperrt statt abgelehnt; Hinweis-Dialog auf der Startseite.

vi.mock('../api/indirectMaterialsMein', () => ({
  getMein: vi.fn(),
  bestaetigeInDerApp: vi.fn(),
  melde: vi.fn(),
  erfasseMeineInventur: vi.fn(),
  aendereMeldung: vi.fn(),
  zieheMeldungZurueck: vi.fn(),
  meineMeldungFotoUrl: (id: string) => `/foto/${id}`,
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
      zustand: 'ok', menge: 1, image_url: null, gemeldet: null, meldung_id: null, meldung_status: null,
    }],
  }],
  persoenlich: [],
  offene_vorgaenge: [{
    id: 'h-1', art: 'uebergabe', created_at: '2026-12-09T10:00:00Z', vehicle_id: 'v-1', vehicle_name: 'Bus 3 (ZH 123)',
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

const MELDUNG: MeineMeldung = {
  id: 'i-1', indirect_material_id: 'm-1', vehicle_id: null, handover_id: null, bezeichnung: 'Bohrhammer',
  inventar_nr: '7', art: 'defekt', text: 'Kabel ab', hat_foto: false, status: 'offen', buero_notiz: null,
  uebernommen_at: null, erledigt_at: null, erledigt_notiz: null, ergebnis: null, zurueckgezogen_grund: null,
  created_at: '2026-12-09T09:00:00Z',
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  sessionStorage.clear()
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
    expect(screen.getByText('Bestätigen geht nur mit Verbindung.')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Melden' }) as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('button', { name: 'Bus 3 (ZH 123) melden' }) as HTMLButtonElement).disabled).toBe(true)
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
    await waitFor(() => expect(melde).toHaveBeenCalledWith({ materialId: 'm-1' }, 'defekt', 'Kabel ab', null))
    expect(await screen.findByText(/Ein defektes Gerät bitte nicht weiter benutzen/)).toBeTruthy()
  })

  it('meldet das Fahrzeug selbst, nur als «defekt»', async () => {
    vi.mocked(getMein).mockResolvedValue({ ...MEIN, offene_vorgaenge: [] })
    vi.mocked(melde).mockResolvedValue({} as never)
    render(<MeinFahrzeugScreen user={USER} onBack={vi.fn()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Bus 3 (ZH 123) melden' }))
    expect(screen.queryByRole('button', { name: 'Verloren' })).toBeNull()
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Warnlampe' } })
    const alle = screen.getAllByRole('button', { name: 'Melden' })
    fireEvent.click(alle[alle.length - 1])
    await waitFor(() => expect(melde).toHaveBeenCalledWith({ vehicleId: 'v-1' }, 'defekt', 'Warnlampe', null))
  })

  it('Annahme je Zeile: unterschreiben erst, wenn jede Zeile beantwortet ist', async () => {
    vi.mocked(getMein).mockResolvedValue(MEIN)
    render(<MeinFahrzeugScreen user={USER} onBack={vi.fn()} />)
    expect(await screen.findByText(/Noch 2 Zeilen ohne Antwort/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Bestätigen' })).toBeNull()
    // Fahrzeug: kein «Nicht erhalten».
    const fz = screen.getByRole('group', { name: 'Antwort zu Fahrzeug: Bus 3 (ZH 123)' })
    expect(fz.textContent).not.toContain('Nicht erhalten')
    fireEvent.click(screen.getByRole('button', { name: 'Alle in Ordnung' }))
    expect((await screen.findByRole('button', { name: 'Bestätigen' }) as HTMLButtonElement).disabled).toBe(true)
    // Ein Mangel braucht einen Text und ergänzt den Satz.
    const zeile = screen.getByRole('group', { name: 'Antwort zu Bohrhammer' })
    fireEvent.click(zeile.querySelector('button:nth-child(2)')!)
    expect(screen.getByText(/Mängel sind je Position vermerkt/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Bestätigen' })).toBeNull()
    fireEvent.change(screen.getByLabelText('Welcher Mangel?'), { target: { value: 'Kabel ab' } })
    expect(screen.getByRole('button', { name: 'Bestätigen' })).toBeTruthy()
    expect(bestaetigeInDerApp).not.toHaveBeenCalled()
  })

  it('«Meine Meldungen»: Schritte, Nachricht des Büros, Ändern und Zurückziehen nur solange gemeldet', async () => {
    const inArbeit: MeineMeldung = {
      ...MELDUNG, id: 'i-2', bezeichnung: 'Laser', status: 'in_arbeit', uebernommen_at: '2026-12-10T08:00:00Z',
      buero_notiz: 'Ersatz liegt bereit',
    }
    vi.mocked(getMein).mockResolvedValue({
      ...MEIN, offene_vorgaenge: [], meldungen: [MELDUNG, inArbeit],
      fahrzeuge: [{ ...MEIN.fahrzeuge[0], an_bord: [{ ...MEIN.fahrzeuge[0].an_bord[0], gemeldet: 'defekt', meldung_id: 'i-1', meldung_status: 'offen' }] }],
    })
    vi.mocked(zieheMeldungZurueck).mockResolvedValue({} as never)
    render(<MeinFahrzeugScreen user={USER} onBack={vi.fn()} />)
    expect(await screen.findByText('Das Büro sieht deine Meldung und meldet sich.')).toBeTruthy()
    expect(screen.getByText(/Das Büro kümmert sich seit/)).toBeTruthy()
    expect(screen.getByText('Büro: Ersatz liegt bereit')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Defekt gemeldet →' })).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Ändern' })).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Zurückziehen' }))
    fireEvent.change(screen.getByPlaceholderText('z.B. war doch nicht defekt'), { target: { value: 'geht wieder' } })
    const knoepfe = screen.getAllByRole('button', { name: 'Zurückziehen' })
    fireEvent.click(knoepfe[knoepfe.length - 1])
    await waitFor(() => expect(zieheMeldungZurueck).toHaveBeenCalledWith('i-1', 'geht wieder'))
  })

  it('ein Lesepaket von vor Phase 5 hat keine Meldungen und bricht nicht', () => {
    const alt = { ...MEIN } as Partial<ImMein>
    delete alt.meldungen
    rememberIndirectMaterials('u-1', alt as ImMein, new Date('2026-12-09T06:30:00Z'))
    expect(loadOfflinePackage('u-1')?.indirectMaterials?.meldungen).toEqual([])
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

  it('poppt bei einer wartenden Bestätigung auf; «Später» gilt für die Sitzung', async () => {
    vi.mocked(getMein).mockResolvedValue(MEIN)
    const onOpen = vi.fn()
    const { unmount } = render(<MeinFahrzeugKachel user={USER} onOpen={onOpen} />)
    const dialog = await screen.findByRole('dialog', { name: 'Übergabe bestätigen' })
    expect(dialog.textContent).toContain('2 Positionen')
    fireEvent.click(screen.getByRole('button', { name: 'Später' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    unmount()
    render(<MeinFahrzeugKachel user={USER} onOpen={onOpen} />)
    await screen.findByText('Übergabe bestätigen — bitte unterschreiben')
    expect(screen.queryByRole('dialog')).toBeNull()
    sessionStorage.clear()
  })

  it('«Jetzt ansehen» öffnet den Screen; offline kein Dialog', async () => {
    vi.mocked(getMein).mockResolvedValue(MEIN)
    const onOpen = vi.fn()
    const { unmount } = render(<MeinFahrzeugKachel user={USER} onOpen={onOpen} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Jetzt ansehen' }))
    expect(onOpen).toHaveBeenCalled()
    unmount()
    setOnline(false)
    render(<MeinFahrzeugKachel user={USER} onOpen={onOpen} />)
    await screen.findAllByText('Übergabe bestätigen — bitte unterschreiben')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('ein Serverfehler bleibt ein Fehler', async () => {
    vi.mocked(getMein).mockRejectedValue(new ApiError(403, 'feature_disabled'))
    const { container } = render(<MeinFahrzeugKachel user={USER} onOpen={vi.fn()} />)
    await waitFor(() => expect(getMein).toHaveBeenCalled())
    expect(container.textContent).toBe('')
  })
})
