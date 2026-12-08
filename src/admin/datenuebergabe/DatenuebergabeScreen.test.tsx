// «Daten an Werkora» (docs/specs/datenuebergabe.md §5.4): Checkliste, Absenden,
// einzeln abgelehnte Dateien — und keine Links auf die übergebenen Dateien (E4).
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { queryClient } from '../../shared/queryClient'

const lade = vi.fn()
const sende = vi.fn()
vi.mock('../../api/datenuebergabe', async (orig) => ({
  ...(await orig<typeof import('../../api/datenuebergabe')>()),
  ladeDatenuebergabe: () => lade(),
  sendeDateien: (k: string, h: string, d: File[]) => sende(k, h, d),
}))

import DatenuebergabeScreen from './DatenuebergabeScreen'

const KOPF = {
  id: 'u-1', uebergabe_no: 7, erwartet: ['mitarbeiter', 'kunden'], status: 'offen',
  letzte_aktivitaet: '2026-12-08T09:00:00Z', created_at: '2026-12-08T08:00:00Z',
}
const DATEI = {
  id: 'd-1', kategorie: 'kunden', dateiname: 'kunden.xlsx', hinweis: null,
  content_type: 'application/x', groesse_bytes: 2048, created_at: '2026-12-08T09:00:00Z',
}
const DATEN = {
  uebergabe: KOPF,
  dateien: [DATEI],
  kategorien: [{ key: 'mitarbeiter', label: 'Mitarbeiter' }, { key: 'kunden', label: 'Kunden' }],
  grenzen: { max_dateien_je_absenden: 5, max_dateien_je_uebergabe: 30, max_datei_mb: 25, max_uebergabe_mb: 300,
    max_hinweis: 300, endungen: ['.pdf', '.xlsx'] },
}

beforeEach(() => {
  queryClient.clear()
  lade.mockReset().mockResolvedValue(DATEN)
  sende.mockReset().mockResolvedValue({
    uebergabe: KOPF, gespeichert: [DATEI], abgelehnt: [{ dateiname: 'x.exe', grund: 'Dieser Dateityp ist nicht erlaubt.' }],
  })
})

describe('DatenuebergabeScreen', () => {
  it('zeigt die Checkliste mit erhalten/offen und die Dateien ohne Link', async () => {
    render(<DatenuebergabeScreen />)
    expect(await screen.findByText('Was wir von euch brauchen')).toBeInTheDocument()
    expect(screen.getByText('erhalten')).toBeInTheDocument()
    expect(screen.getByText('offen')).toBeInTheDocument()
    expect(screen.getByText('kunden.xlsx')).toBeInTheDocument()
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('sendet erst mit Kategorie und Datei und nennt abgelehnte Dateien einzeln', async () => {
    const { container } = render(<DatenuebergabeScreen />)
    const knopf = await screen.findByRole('button', { name: 'An Werkora senden' })
    expect(knopf).toBeDisabled()
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'kunden' } })
    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    const datei = new File(['x'], 'kunden.xlsx')
    fireEvent.change(input, { target: { files: [datei] } })
    expect(knopf).toBeEnabled()
    fireEvent.click(knopf)
    await waitFor(() => expect(sende).toHaveBeenCalledWith('kunden', '', [datei]))
    expect(await screen.findByText(/x\.exe: Dieser Dateityp/)).toBeInTheDocument()
  })

  it('sperrt das Absenden bei zu vielen Dateien', async () => {
    const { container } = render(<DatenuebergabeScreen />)
    await screen.findByRole('button', { name: 'An Werkora senden' })
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'kunden' } })
    const viele = Array.from({ length: 6 }, (_, i) => new File(['x'], `d${i}.pdf`))
    fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: viele } })
    expect(screen.getByRole('alert')).toHaveTextContent('höchstens 5 Dateien')
    expect(screen.getByRole('button', { name: 'An Werkora senden' })).toBeDisabled()
  })
})
