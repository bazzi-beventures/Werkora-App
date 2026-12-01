/**
 * Beleg-Assistent im Screen — docs/specs/buchhaltungs-chat-bexio.md §5.3, E2, E6.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { BelegAssistent } from '../../api/belegAssistent'
import type { KreditorDetail, KreditorSummary } from '../../api/kreditoren'

const getKreditor = vi.fn()
const kreditorVisieren = vi.fn()
vi.mock('../../api/kreditoren', () => ({
  listKreditoren: vi.fn().mockResolvedValue({ bills: [], zaehler: { zu_pruefen: 0, zu_visieren: 1, zu_visieren_meine: 0, badge: 0 } }),
  getKreditor: (id: string) => getKreditor(id),
  holeKreditorDatei: vi.fn().mockResolvedValue(new Blob(['%PDF'], { type: 'application/pdf' })),
  uploadKreditoren: vi.fn(),
  kreditorVisieren: (...a: unknown[]) => kreditorVisieren(...a),
  patchKreditor: vi.fn(),
  kreditorErneutLesen: vi.fn(),
  kreditorZurVisierung: vi.fn(),
  kreditorVisumZuruecknehmen: vi.fn(),
  kreditorAblehnen: vi.fn(),
  kreditorVerwerfen: vi.fn(),
  searchKreditorenProjekte: vi.fn().mockResolvedValue([]),
}))
vi.mock('../../api/admin/suppliers', () => ({
  listSuppliers: vi.fn().mockResolvedValue([]),
  createSupplier: vi.fn(),
}))
const getBelegAssistent = vi.fn()
const beantworten = vi.fn()
const korrigieren = vi.fn()
const regelAnlegen = vi.fn()
vi.mock('../../api/belegAssistent', () => ({
  getBelegAssistent: (id: string) => getBelegAssistent(id),
  beantworten: (...a: unknown[]) => beantworten(...a),
  korrigieren: (...a: unknown[]) => korrigieren(...a),
  regelAnlegen: (...a: unknown[]) => regelAnlegen(...a),
  listKonten: vi.fn().mockResolvedValue([{ nr: '6100', name: 'Unterhalt' }, { nr: '6200', name: 'Fahrzeug' }]),
  listRegeln: vi.fn().mockResolvedValue([]),
  regelAendern: vi.fn(),
  regelLoeschen: vi.fn(),
}))

import KreditorDetailView from './KreditorDetail'

function detail(over: Partial<KreditorDetail> = {}): KreditorDetail {
  const summary: KreditorSummary = {
    id: 'b1', status: 'zu_visieren', source: 'upload', supplier_id: null, supplier_name: 'Coop Pronto',
    bill_number: null, bill_date: '2027-01-14', due_date: null, currency: 'CHF', gross_total: 96.4,
    is_credit_note: false, erfasst_am: '2027-01-14T08:00:00Z', erfasst_von_name: 'Bea',
    lese_status: 'gelesen', lese_fehler: null, projekte: [], sperre: false, iban_status: null,
    visiert_von_name: null, visiert_am: null, skonto_pct: null, skonto_until: null, meine: false,
    zahlungsweg: 'firmenkarte', beleg_nr: null,
  }
  return {
    ...summary,
    supplier: null, supplier_name_beleg: 'Coop Pronto', supplier_uid_beleg: null, net_total: 89.2, vat_total: 7.2,
    payment: null, payment_source: 'keine', file_name: 'q.jpg', mime_type: 'image/jpeg', pages: 1,
    lines: [{ id: 'l1', pos: 1, text: 'Diesel', quantity: null, net_amount: 89.2, vat_rate: 8.1, account_no: '6200',
              project_id: null, project: null, bucket: 'gemeinkosten', herkunft: 'ki', vorschlag_konto: '6200',
              kandidaten: ['6100'], anteil_prozent: null, regel_id: null }],
    vorschlag: { supplier_id: null, supplier_quelle: null, supplier_neu: null, projekt_kandidaten: [], lieferscheine: [] },
    hinweise: [],
    aktionen: { bearbeiten: true, erneut_lesen: false, zur_visierung: false, visieren: true, visum_zuruecknehmen: false, ablehnen: true, verwerfen: true },
    visum_block: null, iban_bestaetigung_noetig: false, abgelehnt_grund: null,
    konten: [{ nr: '6100', name: 'Unterhalt' }, { nr: '6200', name: 'Fahrzeug' }], mwst_saetze: [8.1],
    ...over,
  }
}

function assistent(over: Partial<BelegAssistent> = {}): BelegAssistent {
  return {
    bill_id: 'b1', status: 'zu_visieren', zahlungsweg: 'firmenkarte', zahlungsweg_quelle: 'hand',
    zahlungswege: [{ wert: 'firmenkarte', label: 'Bezahlt mit der Firmenkarte' }, { wert: 'bar', label: 'Bar aus der Kasse' }],
    belegart: 'kassenbon', beleg_nr: null, bexio_ziel: 'expense',
    zeilen: [{ id: 'l1', pos: 1, text: 'Diesel', net_amount: 89.2, buchungsbetrag: 89.2, vat_rate: 8.1,
               account_no: '6200', konto_name: 'Fahrzeug', herkunft: 'ki', vorschlag_konto: '6200',
               kandidaten: [{ nr: '6100', name: 'Unterhalt' }], anteil_prozent: null, project_id: null,
               bucket: 'gemeinkosten', regel_id: null, wahl_offen: true }],
    privatanteil: null,
    faden: [{ id: 'n1', rolle: 'assistent', art: 'begruendung', text: 'Zeile 1: 6200 Fahrzeug — KI-Vorschlag.',
              daten: {}, autor_name: null, created_at: '2027-01-14T08:01:00Z' }],
    offene_rueckfragen: [{ schluessel: 'konto', frage: 'Zeile 1: welches Konto?', zeile: 1, freitext: false,
                           optionen: [{ wert: '6200', label: '6200 Fahrzeug' }, { wert: '6100', label: '6100 Unterhalt' }] }],
    pruefung: [{ code: 'konto_wahl_offen', text: 'Zeile 1: KI-Vorschlag 6200 — bitte Konto bestätigen oder wählen.', sperrt: true, zeile: 1 }],
    kontierung_hash: 'hash-1', visum_gesperrt: true,
    ...over,
  }
}

const bestaetigt = () => assistent({
  zeilen: [{ ...assistent().zeilen[0], herkunft: 'hand', wahl_offen: false }],
  offene_rueckfragen: [], pruefung: [], kontierung_hash: 'hash-2', visum_gesperrt: false,
})

function rendern() {
  return render(<KreditorDetailView billId="b1" isMobile={false} showToast={vi.fn()} onClose={vi.fn()}
                                    onChanged={vi.fn()} onOpen={vi.fn()} assistent />)
}

beforeEach(() => {
  getKreditor.mockReset().mockResolvedValue(detail())
  kreditorVisieren.mockReset().mockResolvedValue(detail({ status: 'visiert' }))
  getBelegAssistent.mockReset().mockResolvedValue(assistent())
  beantworten.mockReset()
  korrigieren.mockReset()
  regelAnlegen.mockReset()
})

describe('Beleg-Assistent', () => {
  it('ein KI-Konto sperrt das Visum, bis es gewählt ist (E6)', async () => {
    const user = userEvent.setup()
    rendern()
    expect(await screen.findByText('Zeile 1: welches Konto?')).toBeTruthy()
    expect(screen.getByText('KI-Vorschlag')).toBeTruthy()
    const visieren = screen.getByRole('button', { name: 'Visieren' })
    expect((visieren as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getAllByText(/bitte Konto bestätigen oder wählen/).length).toBeGreaterThan(0)

    beantworten.mockResolvedValue(bestaetigt())
    getBelegAssistent.mockResolvedValue(bestaetigt())
    await user.click(screen.getByRole('button', { name: '6200 Fahrzeug' }))
    expect(beantworten).toHaveBeenCalledWith('b1', 'konto', '6200', 1)
    await waitFor(() => expect((screen.getByRole('button', { name: 'Visieren' }) as HTMLButtonElement).disabled).toBe(false))
  })

  it('das Visum schickt den Hash der gezeigten Fassung mit (E2)', async () => {
    getBelegAssistent.mockResolvedValue(bestaetigt())
    const user = userEvent.setup()
    rendern()
    const knopf = await screen.findByRole('button', { name: 'Visieren' })
    await waitFor(() => expect((knopf as HTMLButtonElement).disabled).toBe(false))
    await user.click(knopf)
    const dialog = screen.getByRole('dialog', { name: 'Rechnung visieren' })
    await user.click(within(dialog).getByRole('button', { name: 'Visieren' }))
    expect(kreditorVisieren).toHaveBeenCalledWith('b1', false, 'hash-2')
  })

  it('Korrektur im Freitext und «Regel merken»', async () => {
    getBelegAssistent.mockResolvedValue(bestaetigt())
    korrigieren.mockResolvedValue(bestaetigt())
    regelAnlegen.mockResolvedValue({ id: 'r1', bezeichnung: 'Coop Pronto', konto_no: '6200' })
    const user = userEvent.setup()
    rendern()
    await user.type(await screen.findByLabelText('Korrektur'), 'das ist Werkzeug')
    await user.click(screen.getByRole('button', { name: 'Korrigieren' }))
    expect(korrigieren).toHaveBeenCalledWith('b1', 'das ist Werkzeug')
    await user.click(screen.getByRole('button', { name: 'Regel merken' }))
    expect(regelAnlegen).toHaveBeenCalledWith({ aus_beleg: 'b1' })
  })

  it('der Zahlungsweg lässt sich wählen, solange er offen ist', async () => {
    getBelegAssistent.mockResolvedValue(assistent({ zahlungsweg: 'unklar', zahlungsweg_quelle: null }))
    beantworten.mockResolvedValue(assistent({ zahlungsweg: 'bar' }))
    const user = userEvent.setup()
    rendern()
    const wahl = await screen.findByLabelText('Zahlungsweg')
    expect(screen.getByText('noch offen')).toBeTruthy()
    await user.selectOptions(wahl, 'bar')
    expect(beantworten).toHaveBeenCalledWith('b1', 'zahlungsweg', 'bar')
  })
})
