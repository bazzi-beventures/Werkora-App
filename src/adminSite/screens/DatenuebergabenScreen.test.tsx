// Betreiber-Seite «Datenübergaben» (docs/specs/datenuebergabe.md §6): Liste mit
// neuen Dateien, Detail mit Download über die Sitzung, Abschliessen, Anlegen.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { queryClient } from '../../shared/queryClient'

const liste = vi.fn()
const detail = vi.fn()
const anlegen = vi.fn()
const schliessen = vi.fn()
vi.mock('../../api/datenuebergabe', async (orig) => ({
  ...(await orig<typeof import('../../api/datenuebergabe')>()),
  listeDatenuebergaben: (s?: string) => liste(s),
  ladeDatenuebergabeDetail: (id: string) => detail(id),
  legeDatenuebergabeAn: (b: string, e: string[], n: string) => anlegen(b, e, n),
  schliesseDatenuebergabe: (id: string) => schliessen(id),
}))

import DatenuebergabenScreen from './DatenuebergabenScreen'
import { istAltesExcel, werText } from '../../api/datenuebergabe'

const KATEGORIEN = [{ key: 'mitarbeiter', label: 'Mitarbeiter' }, { key: 'kunden', label: 'Kunden' }]
const ZEILE = {
  id: 'u-1', uebergabe_no: 7, tenant_id: 't-1', firma: null, betrieb: 'Muster AG', erwartet: ['mitarbeiter', 'kunden'],
  status: 'offen', notiz: null, letzte_aktivitaet: '2026-12-08T09:00:00Z', geschlossen_am: null, geloescht_am: null,
  created_at: '2026-12-08T08:00:00Z', dateien: 2, ungesichtet: 1, erhalten: ['kunden'],
}
const TENANTS = [
  { id: 't-1', slug: 'muster', name: 'Muster AG', enabled_modules: ['datenuebergabe'], beta_modules: [] },
  { id: 't-2', slug: 'ohne', name: 'Ohne Modul GmbH', enabled_modules: [], beta_modules: [] },
]

beforeEach(() => {
  queryClient.clear()
  liste.mockReset().mockResolvedValue({ uebergaben: [ZEILE], kategorien: KATEGORIEN })
  detail.mockReset().mockResolvedValue({
    uebergabe: ZEILE,
    ereignisse: [{ t: '2026-12-08T09:00:00Z', was: 'upload', wer: 'betrieb:abc', detail: '1 Datei(en), Kunden' }],
    dateien: [{ id: 'd-1', kategorie: 'kunden', dateiname: 'alt.xls', hinweis: null, content_type: 'application/vnd.ms-excel',
      groesse_bytes: 4096, created_at: '2026-12-08T09:00:00Z', gesichtet_am: null, hochgeladen_von: 'abc' }],
    kategorien: KATEGORIEN,
  })
  anlegen.mockReset().mockResolvedValue({ ...ZEILE, id: 'u-2' })
  schliessen.mockReset().mockResolvedValue({})
})

describe('DatenuebergabenScreen', () => {
  it('listet offene Übergaben mit neuen Dateien und Stand der Checkliste', async () => {
    const onOpen = vi.fn()
    render(<DatenuebergabenScreen tenants={TENANTS} onOpen={onOpen} />)
    expect(await screen.findByText('Muster AG')).toBeInTheDocument()
    expect(liste).toHaveBeenCalledWith('offen')
    expect(screen.getByText(/1 neu/)).toBeInTheDocument()
    expect(screen.getByText('1 von 2 offen')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'DU-7' }))
    expect(onOpen).toHaveBeenCalledWith('u-1')
  })

  it('legt eine Übergabe mit Checkliste an und warnt bei ausgeschaltetem Modul', async () => {
    const onOpen = vi.fn()
    render(<DatenuebergabenScreen tenants={TENANTS} onOpen={onOpen} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Neue Übergabe' }))
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 't-2' } })
    expect(screen.getByText(/Das Modul ist bei diesem Betrieb aus/)).toBeInTheDocument()
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 't-1' } })
    fireEvent.click(screen.getByRole('checkbox', { name: /Mitarbeiter/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }))
    await waitFor(() => expect(anlegen).toHaveBeenCalledWith('t-1', ['mitarbeiter'], ''))
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith('u-2'))
  })

  it('zeigt das Detail mit Download-Link, Excel-Hinweis und Verlauf und schliesst ab', async () => {
    render(<DatenuebergabenScreen tenants={TENANTS} initialId="u-1" onOpen={vi.fn()} />)
    const link = await screen.findByRole('link', { name: 'alt.xls' })
    expect(link).toHaveAttribute('href', expect.stringContaining('/pwa/superadmin/datenuebergaben/u-1/dateien/d-1'))
    expect(screen.getByText(/Makros beim Öffnen nicht aktivieren/)).toBeInTheDocument()
    const verlauf = screen.getByRole('region', { name: 'Verlauf' })
    expect(within(verlauf).getByText('Betrieb')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Abschliessen' }))
    await waitFor(() => expect(schliessen).toHaveBeenCalledWith('u-1'))
  })
})

describe('Hilfsfunktionen', () => {
  it('übersetzt den Urheber eines Ereignisses', () => {
    expect(werText('betrieb:123')).toBe('Betrieb')
    expect(werText('betreiber:9')).toBe('Werkora')
    expect(werText('system')).toBe('System')
  })
  it('erkennt alte Excel-Dateien', () => {
    expect(istAltesExcel('Liste.XLS')).toBe(true)
    expect(istAltesExcel('Liste.xlsx')).toBe(false)
  })
})
