// Rückmeldung zum Einlesen einer Lieferanten-PDF, direkt unter der Knopfleiste der Waren:
// läuft (Balken mit Zeitschätzung), fehlgeschlagen oder fertig.
// docs/specs/offerte-neu.md §10.

import { useEffect, useState } from 'react'
import type { PdfEinlesen } from './WarenTeile'
import { balkenPct, leseText } from './leseFortschritt'
import './pdfMeldungen.css'

export function PdfMeldungen({ pdf }: { pdf: PdfEinlesen }) {
  if (pdf.uploading) return <PdfLaeuft datei={pdf.datei} />
  if (pdf.pdfError) return <div className="pdf-meldung pdf-meldung-fehler" role="alert">{pdf.pdfError}</div>
  if (pdf.fertig) return <div className="pdf-meldung pdf-meldung-fertig" role="status">{pdf.fertig}</div>
  return null
}

/** Eingehängt genau so lange, wie gelesen wird — die Uhr startet mit dem Einhängen. */
function PdfLaeuft({ datei }: { datei: string }) {
  const [start] = useState(() => Date.now())
  const [sekunden, setSekunden] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setSekunden(Math.floor((Date.now() - start) / 1000)), 1000)
    return () => clearInterval(t)
  }, [start])

  return (
    <div className="pdf-laeuft">
      <div className="pdf-laeuft-kopf">
        <b>«{datei}» wird gelesen…</b>
        {/* Nicht in der Live-Region: sonst läse der Screenreader jede Sekunde vor. */}
        <span className="on-zahl" aria-hidden="true">{sekunden} s</span>
      </div>
      {/* Ohne aria-valuenow: der Füllstand ist geschätzt, nicht gemessen. */}
      <div className="pdf-laeuft-spur" role="progressbar" aria-label="PDF wird gelesen">
        <div className="pdf-laeuft-balken" style={{ width: `${balkenPct(sekunden)}%` }} />
      </div>
      <span className="on-leise" role="status">{leseText(sekunden)}</span>
    </div>
  )
}
