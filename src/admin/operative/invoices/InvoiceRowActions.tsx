import { apiUrl } from '../../../api/client'
import type { Invoice } from '../../../api/admin/invoices'

/** Hinweis an einer offenen Rechnung: das Projekt hat schon eine bezahlte Rechnung
 *  in der Höhe von Offerte/Rapport (±10 %) — braucht es diese noch?
 *  Regel: services/verrechnung_check.py. */
export function EvtlVerrechnetBadge({ invoice }: { invoice: Pick<Invoice, 'evtl_bereits_verrechnet'> }) {
  if (!invoice.evtl_bereits_verrechnet) return null
  return (
    <span
      className="admin-badge admin-badge-pending"
      style={{ marginLeft: 4 }}
      title="Auf diesem Projekt ist schon eine Rechnung bezahlt, die höchstens 10 % von Offerte und Rapport abweicht. Prüfen, ob es diese Rechnung noch braucht."
    >
      Evtl. bereits verrechnet
    </span>
  )
}

export interface InvoiceActionHandlers {
  onSend: (inv: Invoice) => void
  onPostal: (inv: Invoice) => void
  onPaid: (inv: Invoice) => void
  onArchive: (inv: Invoice) => void
  onUnpay: (inv: Invoice) => void
  /** Pille «bexio: Storno offen». */
  onBexioCancel: (inv: Invoice) => void
  /** Häkchen «Mahnstopp» (WW-86) — ohne Handler fehlt es. */
  onMahnstopp?: (inv: Invoice, mahnstopp: boolean) => void
}

export function InvoiceRowActions({ invoice: inv, acting, on }: {
  invoice: Invoice
  /** id der Rechnung, deren Aktion gerade läuft — sperrt ihre Knöpfe. */
  acting: number | null
  on: InvoiceActionHandlers
}) {
  const busy = acting === inv.id
  const entwurf = inv.status === 'ausstehend' || inv.status === 'offen'
  return (
    <>
      {inv.storage_path && (
        <a
          href={apiUrl(`/pwa/admin/invoices/${inv.id}/pdf`)}
          target="_blank"
          rel="noreferrer"
          className="admin-btn admin-btn-secondary admin-btn-sm"
        >
          PDF
        </a>
      )}
      {entwurf && (
        <>
          <button className="admin-btn admin-btn-primary admin-btn-sm" onClick={() => on.onSend(inv)} disabled={busy}>
            Senden
          </button>
          <button className="admin-btn admin-btn-secondary admin-btn-sm" onClick={() => on.onPostal(inv)} disabled={busy}>
            Per Post versendet
          </button>
        </>
      )}
      {(entwurf || inv.status === 'gesendet') && (
        <>
          <button className="admin-btn admin-btn-success admin-btn-sm" onClick={() => on.onPaid(inv)} disabled={busy}>
            Als bezahlt markieren
          </button>
          <button className="admin-btn admin-btn-secondary admin-btn-sm" onClick={() => on.onArchive(inv)} disabled={busy}>
            Archivieren
          </button>
        </>
      )}
      {inv.status === 'bezahlt' && (
        <button className="admin-btn admin-btn-secondary admin-btn-sm" onClick={() => on.onUnpay(inv)} disabled={busy}>
          Zahlung zurücksetzen
        </button>
      )}
      {/* Mahnstopp (WW-86): Kästchen wie «Termin noch nicht bestätigt» in der
          Einsatzplanung. Nur an versendeten Rechnungen — nur die werden gemahnt. */}
      {inv.status === 'gesendet' && on.onMahnstopp && (
        <label className="admin-btn admin-btn-secondary admin-btn-sm"
          title="Kunde nicht mahnen — die Rechnung fehlt in «Rechnungen überfällig» und im Aufgaben-Board"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: busy ? 'default' : 'pointer' }}>
          <input type="checkbox" checked={!!inv.mahnstopp} disabled={busy}
            onChange={e => on.onMahnstopp?.(inv, e.target.checked)} />
          Mahnstopp
        </label>
      )}
    </>
  )
}
