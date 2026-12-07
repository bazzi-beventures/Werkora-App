/**
 * Karten der Datenpflege — docs/specs/assistent-datenpflege.md §7. Gemockt ist, was
 * ans Netz geht: geändert wird erst nach Klick und Bestätigung, mit Rückgängig.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Nachricht } from '../../api/assistent'

const api = vi.hoisted(() => ({
  ladeVorschau: vi.fn(), zusammenfuehren: vi.fn(), nichtDieselben: vi.fn(), aufraeumen: vi.fn(), rueckgaengig: vi.fn(),
  ladeDubletten: vi.fn(), ladeDatenleichen: vi.fn(), ladeJournal: vi.fn(),
}))
vi.mock('../../api/datenpflege', () => api)

import { DatenleichenKarte, DublettenKarte } from './PflegeKarten'

const eintrag = (id: string, titel: string, zaehler: Record<string, number>) => ({
  id, titel, zeile: 'Seeweg 4, 8000 Zürich', angelegt: '2026-10-01', bexio: false, zaehler, letzte_bewegung: null,
})

const DUBLETTEN: Nachricht = {
  id: 'n-d', rolle: 'assistent', art: 'dubletten', text: '', created_at: '2026-12-07T08:00:00Z',
  daten: {
    art: 'projekt', gruppen_total: 1,
    gruppen: [{
      art: 'projekt', schluessel: 'p-1', signale: ['gleiche Adresse'], unsicher: [],
      eintraege: [eintrag('p-1', 'Seeweg 4 Storen', { rapporte: 3 }), eintrag('p-2', 'Seeweg 4', { dateien: 8, kommentare: 2 })],
    }],
  },
}

const LEICHEN: Nachricht = {
  id: 'n-l', rolle: 'assistent', art: 'datenleichen', text: '', created_at: '2026-12-07T08:00:00Z',
  daten: {
    total: 1, aktion_label: { abschliessen: 'Abschliessen' },
    gruppen: [{ code: 'projekt_fertig_offen', titel: 'Fertig, aber offen', anzahl: 1, faelle: [
      { code: 'projekt_fertig_offen', typ: 'projekt', id: 'p-9', titel: 'Altbau', grund: 'Rechnung bezahlt', aktionen: ['abschliessen'], vorschlag: {} },
    ] }],
  },
}

beforeEach(() => {
  Object.values(api).forEach(f => f.mockReset())
  api.ladeVorschau.mockResolvedValue({
    art: 'projekt', bleibt: { id: 'p-1', titel: 'Seeweg 4 Storen' }, geht: { id: 'p-2', titel: 'Seeweg 4' },
    unterschiede: [{ feld: 'remarks', label: 'Bemerkung', bleibt: 'A', geht: 'B' }],
    ergaenzt: [], zieht_um: { dateien: 8, kommentare: 2 }, hinweise: [],
  })
  api.zusammenfuehren.mockResolvedValue({ journal_id: 'j-1', aenderungen: 11, text: 'Zusammengeführt: 10 Verweise umgehängt.' })
  api.rueckgaengig.mockResolvedValue({ journal_id: 'j-1', zurueck: 11, geblieben: 0, text: 'Zurückgesetzt.' })
  api.aufraeumen.mockResolvedValue({ journal_id: 'j-2', aenderungen: 2, text: '1 Fall aufgeräumt.' })
})

describe('DublettenKarte', () => {
  it('zeigt vor dem Zusammenführen, was ins Hauptprojekt zieht, und bietet Rückgängig', async () => {
    render(<DublettenKarte nachricht={DUBLETTEN} onNav={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Ins Hauptprojekt…' }))
    expect(await screen.findByText('8 Dateien · 2 Kommentare ziehen ins Hauptprojekt «Seeweg 4 Storen».')).toBeTruthy()
    expect(api.zusammenfuehren).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('radio', { name: 'B' }))
    await userEvent.click(screen.getByRole('button', { name: 'Zusammenführen' }))
    await waitFor(() => expect(api.zusammenfuehren).toHaveBeenCalledWith('projekt', 'p-1', 'p-2', { remarks: 'geht' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Rückgängig' }))
    expect(api.rueckgaengig).toHaveBeenCalledWith('j-1')
    expect(await screen.findByText('Zurückgesetzt.')).toBeTruthy()
  })

  it('Hauptprojekt umwählen dreht die Richtung', async () => {
    render(<DublettenKarte nachricht={DUBLETTEN} onNav={vi.fn()} />)
    await userEvent.click(screen.getAllByRole('radio')[1])
    await userEvent.click(screen.getByRole('button', { name: 'Ins Hauptprojekt…' }))
    await waitFor(() => expect(api.ladeVorschau).toHaveBeenCalledWith('projekt', 'p-2', 'p-1'))
  })

  it('«Sind nicht dieselben» merkt sich das Paar', async () => {
    api.nichtDieselben.mockResolvedValue(undefined)
    render(<DublettenKarte nachricht={DUBLETTEN} onNav={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Sind nicht dieselben' }))
    expect(api.nichtDieselben).toHaveBeenCalledWith('projekt', ['p-1', 'p-2'])
    expect(await screen.findByText(/verschiedene Projekte/)).toBeTruthy()
  })
})

describe('DatenleichenKarte', () => {
  it('räumt erst nach Auswahl und Bestätigung auf', async () => {
    render(<DatenleichenKarte nachricht={LEICHEN} onNav={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Fälle auswählen' })).toHaveProperty('disabled', true)
    await userEvent.click(screen.getByRole('checkbox', { name: 'Altbau auswählen' }))
    await userEvent.click(screen.getByRole('button', { name: '1 aufräumen…' }))
    expect(api.aufraeumen).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Aufräumen' }))
    await waitFor(() => expect(api.aufraeumen).toHaveBeenCalledWith([{ code: 'projekt_fertig_offen', id: 'p-9', aktion: 'abschliessen' }]))
    expect(await screen.findByText('1 Fall aufgeräumt.')).toBeTruthy()
  })
})
