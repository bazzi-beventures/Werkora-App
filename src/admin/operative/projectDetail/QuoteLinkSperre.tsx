import { useState } from 'react'
import { sperreQuoteLinks } from '../../../api/admin/quotes'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { fmtDate } from '../../utils/format'
import type { ProjectQuote } from './types'

const juengster = (werte: (string | null | undefined)[]) =>
  werte.reduce<string | null>((a, b) => (b && (!a || new Date(b) > new Date(a)) ? b : a), null)

/** «Links sperren» für die Mail an die falsche Adresse. Nur solange Links draussen sind:
 *  nach der Sperre steht ihr Datum da, bis die Offerte wieder verschickt wird. Zählt über
 *  alle Versionen — zu einem neuen Entwurf kann die alte Fassung noch draussen sein. */
export function QuoteLinkSperre({ versionen, onGesperrt }: {
  versionen: ProjectQuote[]
  onGesperrt?: () => void
}) {
  const [fragt, setFragt] = useState(false)
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState('')

  const quote = versionen[0]
  const versendet = juengster(versionen.map(v => v.sent_at))
  const gesperrt = juengster(versionen.map(v => v.links_gesperrt_at))
  if (!versendet) return null
  if (gesperrt && new Date(gesperrt) > new Date(versendet)) {
    return <span className="proj-doc-meta">Links gesperrt {fmtDate(gesperrt)}</span>
  }

  async function sperren() {
    setLaeuft(true)
    setFehler('')
    try {
      await sperreQuoteLinks(quote.id)
      setFragt(false)
      onGesperrt?.()
    } catch (e: unknown) {
      setFehler(e instanceof Error && e.message ? e.message : 'Das hat nicht geklappt. Bitte nochmals versuchen.')
    } finally {
      setLaeuft(false)
    }
  }

  return (
    <>
      <button
        type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={() => setFragt(true)}
        title="An die falsche Adresse geschickt? Macht die Links aus den bisherigen Mails ungültig"
      >
        Links sperren
      </button>
      {fragt && (
        <ConfirmDialog
          title={`Links von ${quote.quote_number} sperren?`}
          message={<>
            Ansehen, Annehmen und Ablehnen aus den bisherigen Mails gehen danach nicht mehr, auch bei
            Varianten, Zusatzofferten und früheren Versionen dazu. Neue Links gehen mit dem nächsten
            Versand hinaus.
            Das PDF im Anhang der Mail bleibt beim Empfänger.
          </>}
          warning={fehler || undefined}
          confirmLabel="Links sperren"
          busyLabel="Sperre…"
          busy={laeuft}
          variant="danger"
          maxWidth={440}
          onCancel={() => setFragt(false)}
          onConfirm={() => void sperren()}
        />
      )}
    </>
  )
}
