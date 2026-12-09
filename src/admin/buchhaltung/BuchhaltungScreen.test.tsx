/**
 * Buchhaltungsassistent im Screen — docs/specs/buchhaltungs-chat-bexio.md §A4, §A3.
 * Chat: Karte zeigen, Rückfrage beantworten, buchen mit dem Hash der gezeigten
 * Fassung, Nachricht ohne Beleg. Regeln: Liste, anlegen, pausieren.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { BelegKarte, BuchhaltungVerlauf, WissenEintrag } from '../../api/buchhaltung'
import { queryClient } from '../../shared/queryClient'

const getVerlauf = vi.fn()
const sendeNachricht = vi.fn()
const waehle = vi.fn()
const buche = vi.fn()
const listWissen = vi.fn()
const wissenAnlegen = vi.fn()
const wissenAendern = vi.fn()
const getHistorie = vi.fn()
const getBeleg = vi.fn()
vi.mock('../../api/buchhaltung', () => ({
  getVerlauf: () => getVerlauf(),
  sendeNachricht: (...a: unknown[]) => sendeNachricht(...a),
  waehle: (...a: unknown[]) => waehle(...a),
  buche: (...a: unknown[]) => buche(...a),
  verwirf: vi.fn(),
  getKonten: vi.fn().mockResolvedValue({ konten: [{ nr: '6200', name: 'Fahrzeugaufwand' }, { nr: '4000', name: 'Material' }], quelle: 'bexio' }),
  listWissen: () => listWissen(),
  wissenAnlegen: (...a: unknown[]) => wissenAnlegen(...a),
  wissenAendern: (...a: unknown[]) => wissenAendern(...a),
  wissenLoeschen: vi.fn(),
  getHistorie: (q: string) => getHistorie(q),
  getBeleg: (id: string) => getBeleg(id),
}))
const searchKreditorenProjekte = vi.fn()
vi.mock('../../api/kreditoren', () => ({
  uploadKreditoren: vi.fn(),
  holeKreditorDatei: vi.fn(),
  searchKreditorenProjekte: (q: string) => searchKreditorenProjekte(q),
}))

import BuchhaltungScreen from './BuchhaltungScreen'

function karte(over: Partial<BelegKarte> = {}): BelegKarte {
  return {
    id: 'b1', status: 'zu_pruefen', lese_status: 'gelesen', lese_fehler: null,
    erfasst_am: '2026-12-01T08:00:00Z', erfasst_von_name: 'Bea', file_name: 'q.jpg', mime_type: 'image/jpeg',
    lieferant: 'Coop Pronto', beleg_datum: '2026-12-01', waehrung: 'CHF', betrag: 96.4, netto: 89.2, mwst: 7.2,
    belegart: 'quittung', zahlungsweg: 'unklar', zahlungsweg_label: 'unklar', beleg_nr: null,
    gebucht: false, gebucht_von_name: null, bexio_status: null, bexio_hinweis: null,
    zeilen: [{ id: 'l1', pos: 1, text: 'Diesel', net_amount: 89.2, buchungsbetrag: 89.2, vat_rate: 8.1,
               account_no: '6200', konto_name: 'Fahrzeugaufwand', herkunft: 'ki', anteil_prozent: null,
               project_id: null, bucket: 'gemeinkosten' }],
    privatanteil: null, faden: [],
    offene_rueckfragen: [{ schluessel: 'zahlungsweg', frage: 'Wie wurde bezahlt?', freitext: false, zeile: null,
                           optionen: [{ wert: 'firmenkarte', label: 'Firmenkarte' }, { wert: 'inhaber', label: 'Privat ausgelegt' }] }],
    pruefung: [{ code: 'zahlungsweg_unklar', text: 'Zahlungsweg fehlt', sperrt: true, zeile: null }],
    kontierung_hash: 'h1', buchbar: false,
    ...over,
  } as BelegKarte
}

function verlauf(belege: BelegKarte[]): BuchhaltungVerlauf {
  return { belege, allgemein: [], bexio: { verbunden: true, hinweis: null } } as BuchhaltungVerlauf
}

beforeEach(() => {
  queryClient.clear()
  vi.clearAllMocks()
  Element.prototype.scrollIntoView = vi.fn()
})

describe('Chat', () => {
  it('beantwortet die Rückfrage per Knopf und bucht danach die gezeigte Fassung', async () => {
    getVerlauf.mockResolvedValue(verlauf([karte()]))
    const geklaert = karte({ zahlungsweg: 'firmenkarte', offene_rueckfragen: [], pruefung: [], buchbar: true, kontierung_hash: 'h2' })
    waehle.mockResolvedValue(geklaert)
    buche.mockResolvedValue({ ...geklaert, gebucht: true, status: 'uebergeben', beleg_nr: 'WK-26-0001' })
    const user = userEvent.setup()
    render(<BuchhaltungScreen />)

    const k = await screen.findByRole('article', { name: /Coop Pronto/ })
    expect(within(k).getByRole('button', { name: 'Buchen' })).toBeDisabled()
    await user.click(within(k).getByRole('button', { name: 'Firmenkarte' }))
    expect(waehle).toHaveBeenCalledWith('b1', 'zahlungsweg', 'firmenkarte')

    await waitFor(() => expect(within(k).getByRole('button', { name: 'Buchen' })).toBeEnabled())
    await user.click(within(k).getByRole('button', { name: 'Buchen' }))
    expect(buche).toHaveBeenCalledWith('b1', 'h2')
    expect(await within(k).findByText('WK-26-0001')).toBeInTheDocument()
  })

  it('schreibt ohne offenen Beleg an den Assistenten (ohne bill_id)', async () => {
    getVerlauf.mockResolvedValue(verlauf([]))
    sendeNachricht.mockResolvedValue({
      beleg: null,
      nachrichten: [
        { id: 'n1', rolle: 'nutzer', art: 'chat', text: 'merk dir: Sunrise halb privat', daten: {}, autor_name: 'Bea', created_at: '2026-12-02T08:00:00Z' },
        { id: 'n2', rolle: 'assistent', art: 'gemerkt', text: 'Gemerkt.', daten: {}, autor_name: null, created_at: '2026-12-02T08:00:01Z' },
      ],
    })
    const user = userEvent.setup()
    render(<BuchhaltungScreen />)
    const feld = await screen.findByRole('textbox', { name: 'Nachricht an den Assistenten' })
    await user.type(feld, 'merk dir: Sunrise halb privat{Enter}')
    expect(sendeNachricht).toHaveBeenCalledWith('merk dir: Sunrise halb privat', null)
    expect(await screen.findByText('Gemerkt.')).toBeInTheDocument()
    expect(feld).toHaveValue('')
  })

  it('schickt eine Nachricht an den offenen Beleg', async () => {
    getVerlauf.mockResolvedValue(verlauf([karte()]))
    sendeNachricht.mockResolvedValue({ beleg: karte(), nachrichten: [] })
    const user = userEvent.setup()
    render(<BuchhaltungScreen />)
    await screen.findByRole('article', { name: /Coop Pronto/ })
    await user.type(screen.getByRole('textbox', { name: 'Nachricht an den Assistenten' }), 'privat bezahlt{Enter}')
    expect(sendeNachricht).toHaveBeenCalledWith('privat bezahlt', 'b1')
  })
})

describe('Projekt', () => {
  it('sucht das Projekt in der Rückfrage und zeigt es danach an der Zeile', async () => {
    const offen = karte({
      zahlungsweg: 'offen', buchbar: true, pruefung: [],
      zeilen: [{ ...karte().zeilen[0], bucket: 'projekt', project_id: null, projekt: null }],
      offene_rueckfragen: [{ schluessel: 'projekt', frage: 'Zu welchem Projekt gehört der Beleg? Projekt suchen — oder:',
                             freitext: false, zeile: null,
                             optionen: [{ wert: 'lager', label: 'Lager' }, { wert: 'gemeinkosten', label: 'Gemeinkosten' }] }],
    })
    getVerlauf.mockResolvedValue(verlauf([offen]))
    searchKreditorenProjekte.mockResolvedValue([
      { project_id: 'p7', number: '2600515', name: 'Bad Müller', customer: 'Müller', locality: 'Winterthur' }])
    waehle.mockResolvedValue(karte({ ...offen, offene_rueckfragen: [],
      zeilen: [{ ...offen.zeilen[0], project_id: 'p7', projekt: '2600515 Bad Müller' }] }))
    const user = userEvent.setup()
    render(<BuchhaltungScreen />)
    const k = await screen.findByRole('article', { name: /Coop Pronto/ })
    await user.type(within(k).getByRole('searchbox', { name: 'Projekt suchen' }), 'Müller')
    await user.click(await within(k).findByRole('button', { name: /2600515 Bad Müller/ }))
    expect(waehle).toHaveBeenCalledWith('b1', 'projekt', 'p7')
    expect(await within(k).findByText(/Projekt 2600515 Bad Müller/)).toBeInTheDocument()
    expect(within(k).queryByRole('searchbox', { name: 'Projekt suchen' })).toBeNull()
  })
})

describe('Regeln', () => {
  const eintrag: WissenEintrag = {
    id: 'r1', text: 'Shell ist Tanken, Konto 6200', quelle: 'assistent', bezeichnung: 'Shell', muster_uid: null,
    muster_name: 'Shell', muster_text: null, konto_no: '6200', zahlungsweg: 'firmenkarte', anteil_prozent: null,
    aktiv: true, angelegt_von_name: null, created_at: '2026-12-01T08:00:00Z', zuletzt_benutzt: null,
  } as WissenEintrag

  it('zeigt das Wissen, legt an und pausiert', async () => {
    getVerlauf.mockResolvedValue(verlauf([]))
    listWissen.mockResolvedValue([eintrag])
    wissenAnlegen.mockResolvedValue(eintrag)
    wissenAendern.mockResolvedValue({ ...eintrag, aktiv: false })
    const user = userEvent.setup()
    render(<BuchhaltungScreen />)
    await user.click(screen.getByRole('button', { name: 'Regeln' }))

    expect(await screen.findByText('Shell ist Tanken, Konto 6200')).toBeInTheDocument()
    expect(screen.getByText('vom Assistenten')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Merken' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/Lieferanten nennen/)
    expect(wissenAnlegen).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText('Regel in Worten'), 'Swisscom halb privat')
    await user.click(screen.getByRole('button', { name: 'Merken' }))
    expect(wissenAnlegen).toHaveBeenCalledWith({ text: 'Swisscom halb privat', muster_name: null, konto_no: null, zahlungsweg: null })

    await user.click(screen.getByRole('button', { name: 'Pausieren' }))
    expect(wissenAendern).toHaveBeenCalledWith('r1', { aktiv: false })
  })

  it('bearbeitet eine Regel im Dialog', async () => {
    getVerlauf.mockResolvedValue(verlauf([]))
    listWissen.mockResolvedValue([eintrag])
    wissenAendern.mockRejectedValueOnce(new Error('Konto: nur Aufwandskonten der Klassen 4 oder 6.'))
    wissenAendern.mockResolvedValue({ ...eintrag, text: 'Shell ist Unterhalt', quelle: 'hand' })
    const user = userEvent.setup()
    render(<BuchhaltungScreen />)
    await user.click(screen.getByRole('button', { name: 'Regeln' }))
    await user.click(await screen.findByRole('button', { name: 'Bearbeiten' }))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(/nicht mehr um/)).toBeInTheDocument()
    const satz = within(dialog).getByLabelText('Regel in Worten')
    expect(satz).toHaveValue('Shell ist Tanken, Konto 6200')
    await user.clear(satz)
    await user.type(satz, 'Shell ist Unterhalt')
    await user.click(within(dialog).getByRole('button', { name: 'Speichern' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/Aufwandskonten/)

    await user.click(within(dialog).getByRole('button', { name: 'Speichern' }))
    expect(wissenAendern).toHaveBeenLastCalledWith('r1', {
      text: 'Shell ist Unterhalt', muster_name: 'Shell', konto_no: '6200', zahlungsweg: 'firmenkarte' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })
})

describe('Verlauf', () => {
  it('listet Gebuchtes, sucht und klappt die Karte auf', async () => {
    getVerlauf.mockResolvedValue(verlauf([]))
    const eintrag = {
      id: 'b9', beleg_nr: 'WK-26-0001', lieferant: 'Hasler + Co AG', file_name: 'r.pdf', beleg_datum: '2026-10-31',
      betrag: 165.05, waehrung: 'CHF', zahlungsweg_label: 'Rechnung, wird noch bezahlt', konto: '4000 Material',
      bexio_status: 'posteingang', gebucht_von_name: 'Luca', gebucht_am: '2026-12-02T10:00:00Z',
    }
    getHistorie.mockImplementation((q: string) => Promise.resolve(
      { eintraege: q === 'Polybau' ? [] : [eintrag], mehr: false }))
    getBeleg.mockResolvedValue(karte({ id: 'b9', lieferant: 'Hasler + Co AG', gebucht: true, status: 'uebergeben',
                                       beleg_nr: 'WK-26-0001', offene_rueckfragen: [], pruefung: [] }))
    const user = userEvent.setup()
    render(<BuchhaltungScreen />)
    await user.click(screen.getByRole('button', { name: 'Verlauf' }))

    const zeile = await screen.findByRole('button', { name: /Hasler \+ Co AG/ })
    expect(zeile).toHaveTextContent('WK-26-0001')
    expect(zeile).toHaveTextContent('Im bexio-Posteingang')
    await user.click(zeile)
    const k = await screen.findByRole('article', { name: /Hasler/ })
    expect(getBeleg).toHaveBeenCalledWith('b9')
    expect(within(k).queryByRole('button', { name: 'Buchen' })).toBeNull()

    await user.type(screen.getByRole('searchbox', { name: 'Belege suchen' }), 'Polybau')
    expect(await screen.findByText('Nichts gefunden für «Polybau».')).toBeInTheDocument()
    expect(getHistorie).toHaveBeenLastCalledWith('Polybau')
  })
})
