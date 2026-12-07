// «Text bearbeiten» an einer erstellten, noch nicht versendeten Rechnung (WW-130):
// «Ausgeführte Arbeiten» und «Bemerkung» nachträglich schreiben oder ändern, ohne
// die Rechnung zu ersetzen. Der Server baut das PDF neu (gleiche Nummer, gleicher
// Betrag) — Guards in services/invoice_send_flow.py::texte_aendern.

import { useState } from 'react'
import { ConfirmDialog } from './ConfirmDialog'
import { AutoGrowTextarea } from './AutoGrowTextarea'

interface Props {
  invoiceNumber: string
  workDescription: string | null | undefined
  remark: string | null | undefined
  /** true = gespeichert, Dialog schliesst. */
  onSave: (workDescription: string, remark: string) => Promise<boolean>
  onClose: () => void
}

export function RechnungTexteDialog({ invoiceNumber, workDescription, remark, onSave, onClose }: Props) {
  const [work, setWork] = useState(workDescription ?? '')
  const [bemerkung, setBemerkung] = useState(remark ?? '')
  const [busy, setBusy] = useState(false)

  async function speichern() {
    setBusy(true)
    const ok = await onSave(work.trim(), bemerkung.trim())
    setBusy(false)
    if (ok) onClose()
  }

  return (
    <ConfirmDialog
      title="Rechnungstext bearbeiten"
      message={<>{invoiceNumber} · Betrag und Positionen bleiben, das PDF wird neu erstellt.</>}
      confirmLabel="Speichern"
      busyLabel="Wird gespeichert…"
      busy={busy}
      variant="primary"
      maxWidth={560}
      onCancel={() => { if (!busy) onClose() }}
      onConfirm={() => void speichern()}
    >
      <div style={{ marginBottom: 12 }}>
        <label className="admin-form-label" htmlFor="rechnung-texte-work">Ausgeführte Arbeiten</label>
        <AutoGrowTextarea
          id="rechnung-texte-work"
          className="admin-form-input"
          minRows={4}
          maxLength={4000}
          value={work}
          placeholder="Was genau gemacht wurde. Leer lassen, um den Block wegzulassen."
          onChange={e => setWork(e.target.value)}
          disabled={busy}
        />
        <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 4 }}>
          Steht auf der Rechnung über den Positionen.
        </div>
      </div>
      <div>
        <label className="admin-form-label" htmlFor="rechnung-texte-remark">Bemerkung</label>
        <AutoGrowTextarea
          id="rechnung-texte-remark"
          className="admin-form-input"
          minRows={2}
          maxLength={1000}
          value={bemerkung}
          placeholder="z.B. Referenz oder Projekt-Nr. des Kunden. Leer lassen, um den Block wegzulassen."
          onChange={e => setBemerkung(e.target.value)}
          disabled={busy}
        />
      </div>
    </ConfirmDialog>
  )
}
