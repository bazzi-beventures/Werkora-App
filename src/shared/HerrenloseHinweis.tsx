import { useState } from 'react'
import type { ZeitAction } from '../api/chat'
import { blendeHerrenloseAus, ladeHerrenlose, type HerrenloseArt } from './herrenloseEintraege'
import './herrenloseHinweis.css'

const STEMPEL_NAME: Partial<Record<ZeitAction, string>> = {
  clock_in: 'Einstempeln', clock_out: 'Ausstempeln', start_break: 'Pause starten', end_break: 'Pause beenden',
}

function zeitpunkt(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('de-CH', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

/**
 * Wartende Einträge aus der Zeit vor v27, deren Besitzer auf einem geteilten Gerät
 * nicht feststand (herrenloseEintraege.ts). Nichts davon wurde gesendet.
 */
export function HerrenloseHinweis({ art, userId }: { art: HerrenloseArt; userId: string }) {
  const [eintraege, setEintraege] = useState(() => ladeHerrenlose(userId))
  const zeilen = art === 'stempel'
    ? eintraege.stempel.map(s => `${STEMPEL_NAME[s.action] ?? s.action} ${zeitpunkt(s.recorded_at)}`)
    : eintraege.entwuerfe.map(t => `«${t}»`)
  if (zeilen.length === 0) return null

  return (
    <div className="action-result action-result-error herrenlos">
      <div>
        {art === 'stempel'
          ? 'Auf diesem Gerät warteten Stempel, die zu keinem Konto passen. Sie wurden nicht gebucht:'
          : 'Auf diesem Gerät warteten Projekt-Entwürfe, die zu keinem Konto passen. Sie wurden nicht gesendet:'}
      </div>
      <ul className="herrenlos-liste">
        {zeilen.map((z, i) => <li key={i}>{z}</li>)}
      </ul>
      <div>
        {art === 'stempel'
          ? 'Ist etwas davon von dir? Dann stelle unten einen Korrekturantrag.'
          : 'Ist etwas davon von dir? Dann erfasse es bitte neu.'}
      </div>
      <button
        type="button" className="herrenlos-weg"
        onClick={() => { blendeHerrenloseAus(art, userId); setEintraege(ladeHerrenlose(userId)) }}
      >
        Ausblenden
      </button>
    </div>
  )
}
