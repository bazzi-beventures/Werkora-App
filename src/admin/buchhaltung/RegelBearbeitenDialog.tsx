import { useState } from 'react'
import type { WissenEingabe, WissenEintrag } from '../../api/buchhaltung'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { wissenEingabe, type WissenEntwurf } from './buchhaltungLogik'

/**
 * Eine bestehende Regel ändern (Reiter «Regeln»): Satz, Lieferant, Konto, Zahlungsweg.
 * Eine geänderte Regel gilt danach als eigene — der Assistent schreibt sie beim Buchen
 * nicht mehr um, sondern weist nur noch darauf hin (Server: admin_buchhaltung.py).
 */

interface Props {
  regel: WissenEintrag
  konten: { nr: string; name: string }[]
  zahlungswege: { wert: string; label: string }[]
  /** Speichert; wirft mit Klartext, wenn der Server ablehnt (der Fehler steht dann im Dialog). */
  onSave: (eingabe: WissenEingabe) => Promise<void>
  onClose: () => void
}

export function RegelBearbeitenDialog({ regel, konten, zahlungswege, onSave, onClose }: Props) {
  const [entwurf, setEntwurf] = useState<WissenEntwurf>({
    text: regel.text || regel.bezeichnung || '', muster_name: regel.muster_name ?? '',
    konto_no: regel.konto_no ?? '', zahlungsweg: regel.zahlungsweg ?? '',
  })
  const [fehler, setFehler] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Ein Konto, das der Kontenplan (nicht mehr) kennt, bleibt wählbar statt still zu verschwinden.
  const kontoFehlt = regel.konto_no && !konten.some(k => k.nr === regel.konto_no)

  async function speichern() {
    const { eingabe, fehler: f } = wissenEingabe(entwurf)
    if (f) { setFehler(f); return }
    setFehler(null)
    setBusy(true)
    try {
      await onSave(eingabe)
      onClose()
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Das hat nicht geklappt.')
    } finally {
      setBusy(false)
    }
  }

  const setze = (feld: keyof WissenEntwurf) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setEntwurf(s => ({ ...s, [feld]: e.target.value }))

  return (
    <ConfirmDialog
      title="Regel bearbeiten"
      message="Der Satz ist das, was der Assistent liest — passt ihn an, wenn ihr Konto oder Zahlungsweg ändert."
      warning={regel.quelle === 'assistent'
        ? 'Nach dem Speichern gilt die Regel als eure eigene: der Assistent schreibt sie beim Buchen nicht mehr um.'
        : null}
      confirmLabel="Speichern" busyLabel="Speichern…" busy={busy} variant="primary" maxWidth={560}
      onCancel={() => { if (!busy) onClose() }}
      onConfirm={() => void speichern()}
    >
      <div className="admin-form-group">
        <label className="admin-form-label" htmlFor="bh-regel-edit-text">Regel in Worten</label>
        <input id="bh-regel-edit-text" className="admin-form-input" value={entwurf.text} maxLength={500}
               onChange={setze('text')} disabled={busy} />
      </div>
      <div className="admin-form-group">
        <label className="admin-form-label" htmlFor="bh-regel-edit-lieferant">Lieferant (optional)</label>
        <input id="bh-regel-edit-lieferant" className="admin-form-input" value={entwurf.muster_name} maxLength={120}
               onChange={setze('muster_name')} disabled={busy} />
      </div>
      <div className="admin-form-group">
        <label className="admin-form-label" htmlFor="bh-regel-edit-konto">Konto (optional)</label>
        <select id="bh-regel-edit-konto" className="admin-form-input" value={entwurf.konto_no}
                onChange={setze('konto_no')} disabled={busy}>
          <option value="">—</option>
          {kontoFehlt && <option value={regel.konto_no ?? ''}>{regel.konto_no}</option>}
          {konten.map(k => <option key={k.nr} value={k.nr}>{k.nr} {k.name}</option>)}
        </select>
      </div>
      <div className="admin-form-group">
        <label className="admin-form-label" htmlFor="bh-regel-edit-zw">Zahlungsweg (optional)</label>
        <select id="bh-regel-edit-zw" className="admin-form-input" value={entwurf.zahlungsweg}
                onChange={setze('zahlungsweg')} disabled={busy}>
          {zahlungswege.map(z => <option key={z.wert} value={z.wert}>{z.label}</option>)}
        </select>
      </div>
      {fehler && <div className="bh-hinweis sperre" role="alert">{fehler}</div>}
    </ConfirmDialog>
  )
}
