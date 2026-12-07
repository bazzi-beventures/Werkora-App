/**
 * «Neue Rechnung» — eine Rechnung ohne Projekt und ohne Rapport.
 *
 * Spec: docs/specs/admin-werkora-ch.md §8.2 a, §4.3/3.
 *
 * Der Normalfall dieses Produkts ist: die Rechnung folgt aus abgenommener
 * Arbeit, also aus Rapporten oder einer Offerte. Dieser Dialog ist die
 * Ausnahme, und er existiert für einen konkreten Fall — die Abo-Rechnung an
 * die Mandanten, die weder das eine noch das andere hat (E2/E9).
 *
 * Deshalb hängt er an `freie_rechnung` (Stufe beta, Default aus). Ohne Flag
 * gibt es den Knopf nicht, und der Server antwortet zusätzlich 403: der
 * Rapport-Zwang soll nicht als Nebenwirkung der eigenen Buchhaltung fallen.
 *
 * **Gerechnet wird nicht hier.** Die Zeilensumme unten ist eine Anzeige; die
 * verbindliche Summe zieht das Backend über `compute_invoice_total` — dieselbe
 * Funktion wie bei der Projektrechnung. Ein zweiter Rechenweg im Frontend wäre
 * die klassische Art, sich um Rappen von der Buchhaltung zu entfernen.
 */
import { useMemo, useState } from 'react'
import { generateFreeInvoice } from '../../api/admin'
import type { KundenstammEintrag } from '../../api/admin'
import { CustomerCombobox } from './CustomerCombobox'
import { backdropCloseProps } from '../../shared/backdropClose'
import { zahl, zeilenPruefen } from './freeInvoiceZeilen'
import type { Zeile } from './freeInvoiceZeilen'

/** Wie `services/free_invoice.py`: mehr Zeilen nimmt der Server nicht an. */
const MAX_POSITIONEN = 100
const STANDARD_FRIST_TAGE = 30
// Wie services/rechnungs_bezug.INHALT_MAX — steht im Mail-Betreff und im PDF-Titel.
const INHALT_MAX = 120

const LEERE_ZEILE: Zeile = { text: '', menge: '1', einheit: 'Stk', einzelpreis: '' }

interface Props {
  customers: KundenstammEintrag[]
  onClose: () => void
  onCreated: (invoiceNumber: string) => void
}

export default function FreeInvoiceDialog({ customers, onClose, onCreated }: Props) {
  const [customerId, setCustomerId] = useState('')
  const [inhalt, setInhalt] = useState('')
  const [zeilen, setZeilen] = useState<Zeile[]>([{ ...LEERE_ZEILE }])
  const [frist, setFrist] = useState(String(STANDARD_FRIST_TAGE))
  const [remark, setRemark] = useState('')
  const [fehler, setFehler] = useState('')
  const [laeuft, setLaeuft] = useState(false)

  const total = useMemo(
    () => zeilen.reduce((s, z) => {
      const m = zahl(z.menge)
      const p = zahl(z.einzelpreis)
      return s + (Number.isNaN(m) || Number.isNaN(p) ? 0 : m * p)
    }, 0),
    [zeilen],
  )

  function setzeZeile(i: number, feld: keyof Zeile, wert: string) {
    setZeilen((alt) => alt.map((z, j) => (j === i ? { ...z, [feld]: wert } : z)))
  }

  async function absenden() {
    setFehler('')
    if (!customerId) { setFehler('Kunde wählen.'); return }
    // Der Bezug der Rechnung — ohne ihn spräche die Mail von «Projekt <Kunde>».
    if (!inhalt.trim()) { setFehler('Inhalt angeben — worum geht es auf dieser Rechnung?'); return }

    const { fehler: f, positionen } = zeilenPruefen(zeilen)
    if (f) { setFehler(f); return }

    const tage = Number(frist)
    if (!Number.isInteger(tage) || tage < 0 || tage > 365) {
      setFehler('Zahlungsfrist: ganze Zahl zwischen 0 und 365.')
      return
    }

    setLaeuft(true)
    try {
      const res = await generateFreeInvoice({
        customer_id: customerId,
        inhalt: inhalt.trim(),
        positions: positionen,
        payment_terms_days: tage,
        remark: remark.trim() || undefined,
      })
      onCreated(res.invoice_number)
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Die Rechnung konnte nicht erzeugt werden.')
    } finally {
      setLaeuft(false)
    }
  }

  // Ein Klick daneben wirft keine halb erfasste Rechnung weg — schliessen
  // geht dann nur über «Abbrechen» bzw. das ×.
  const angefangen =
    customerId !== '' || inhalt.trim() !== '' || remark.trim() !== '' ||
    zeilen.some((z) => z.text.trim() !== '' || z.einzelpreis.trim() !== '')

  return (
    <div className="admin-modal-overlay" {...backdropCloseProps(onClose, { blockWhen: () => angefangen })}>
      <div className="admin-modal admin-modal-lg" role="dialog" aria-modal="true" aria-label="Neue Rechnung">
        <div className="admin-modal-header">
          <h2 className="admin-modal-title">Neue Rechnung</h2>
          <button type="button" className="admin-modal-close" onClick={onClose} aria-label="Schliessen">×</button>
        </div>

        <div className="admin-modal-body">
          <label className="admin-form-label">
            Kunde
            <CustomerCombobox customers={customers} value={customerId} onChange={setCustomerId} />
          </label>

          {/* Worum es geht — steht im PDF-Titel und im Betreff der Mail. Die Rechnung
              hat kein Projekt; ohne Inhalt hätte sie keinen Bezug. */}
          <label className="admin-form-label">
            Inhalt
            <input
              className="admin-form-input"
              value={inhalt}
              maxLength={INHALT_MAX}
              placeholder="z. B. Hagelschaden-Modul"
              onChange={(e) => setInhalt(e.target.value)}
            />
          </label>

          <div className="admin-form-label">Positionen</div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Beschreibung</th>
                  <th style={{ width: '5.5rem' }}>Menge</th>
                  <th style={{ width: '6rem' }}>Einheit</th>
                  <th style={{ width: '7rem' }}>Einzelpreis</th>
                  <th style={{ width: '7rem' }}>Betrag</th>
                  <th style={{ width: '3rem' }} />
                </tr>
              </thead>
              <tbody>
                {zeilen.map((z, i) => {
                  const m = zahl(z.menge)
                  const pr = zahl(z.einzelpreis)
                  const betrag = Number.isNaN(m) || Number.isNaN(pr) ? null : m * pr
                  return (
                    <tr key={i}>
                      <td>
                        <input
                          className="admin-form-input"
                          aria-label={`Beschreibung Position ${i + 1}`}
                          value={z.text}
                          onChange={(e) => setzeZeile(i, 'text', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          className="admin-form-input"
                          inputMode="decimal"
                          aria-label={`Menge Position ${i + 1}`}
                          value={z.menge}
                          onChange={(e) => setzeZeile(i, 'menge', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          className="admin-form-input"
                          aria-label={`Einheit Position ${i + 1}`}
                          value={z.einheit}
                          onChange={(e) => setzeZeile(i, 'einheit', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          className="admin-form-input"
                          inputMode="decimal"
                          aria-label={`Einzelpreis Position ${i + 1}`}
                          value={z.einzelpreis}
                          onChange={(e) => setzeZeile(i, 'einzelpreis', e.target.value)}
                        />
                      </td>
                      <td>{betrag === null ? '—' : betrag.toFixed(2)}</td>
                      <td>
                        {zeilen.length > 1 && (
                          <button
                            type="button"
                            className="admin-btn admin-btn-secondary admin-btn-sm"
                            aria-label={`Position ${i + 1} entfernen`}
                            onClick={() => setZeilen((alt) => alt.filter((_, j) => j !== i))}
                          >
                            ×
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <button
            type="button"
            className="admin-btn admin-btn-secondary admin-btn-sm"
            style={{ alignSelf: 'flex-start' }}
            disabled={zeilen.length >= MAX_POSITIONEN}
            onClick={() => setZeilen((alt) => [...alt, { ...LEERE_ZEILE }])}
          >
            Position hinzufügen
          </button>

          <div className="admin-form-row">
            <label className="admin-form-label">
              Zahlungsfrist (Tage)
              <input
                className="admin-form-input"
                inputMode="numeric"
                value={frist}
                onChange={(e) => setFrist(e.target.value)}
              />
            </label>
          </div>

          <label className="admin-form-label">
            Bemerkung (optional)
            <input
              className="admin-form-input"
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
            />
          </label>

          {/* Anzeige, nicht Buchhaltung — die verbindliche Summe rechnet das
              Backend (siehe Kopf). */}
          <div className="admin-modal-total">Total CHF {total.toFixed(2)}</div>

          {fehler && <div className="admin-error">{fehler}</div>}
        </div>

        <div className="admin-modal-footer">
          <button type="button" className="admin-btn admin-btn-secondary" onClick={onClose}>
            Abbrechen
          </button>
          <button type="button" className="admin-btn admin-btn-primary" disabled={laeuft} onClick={absenden}>
            {laeuft ? 'Erzeuge…' : 'Rechnung erzeugen'}
          </button>
        </div>
      </div>
    </div>
  )
}
