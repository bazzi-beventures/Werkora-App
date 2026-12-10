// Kachel «Mein Fahrzeug» auf der Startseite der Monteur-App (docs/specs/indirect-materials.md §8).
// Erscheint nur, wenn der Person etwas zugeteilt ist oder eine Bestätigung, Inventur oder
// Meldung sie betrifft; was ansteht, färbt sie wie eine Aufgabe (amber), sonst ist sie ruhig.
//
// Wartet eine Bestätigung, poppt daneben ein Dialog auf (§14.3): «Jetzt ansehen» oder
// «Später» (gilt für diese Sitzung und diesen Vorgang). Offline und aus dem Lesepaket nicht.
import { useState } from 'react'
import type { UserInfo } from '../api/auth'
import { BetaBadge } from '../shared/BetaBadge'
import { useOnline } from '../shared/useOnline'
import { datum, hinweisVorgang, kachelText, kachelTitel, merkeSpaeter, spaeterGewaehlt, stehtAn, VORGANG_TEXT } from './meinModell'
import { useMeinFahrzeug } from './useMeinFahrzeug'
import './meinFahrzeug.css'

export function MeinFahrzeugKachel({ user, onOpen }: { user: UserInfo; onOpen: () => void }) {
  const { data } = useMeinFahrzeug(user)
  const online = useOnline()
  const [spaeter, setSpaeter] = useState(() => spaeterGewaehlt())
  if (!data?.mein.hat_etwas) return null
  const offen = stehtAn(data.mein)
  const vorgang = hinweisVorgang(data.mein, online, !!data.offlineSeit, spaeter)
  const positionen = vorgang ? vorgang.positionen.length + (vorgang.vehicle_name ? 1 : 0) : 0
  return (
    <>
      <div className={`tile ${offen ? 'tile-amber' : 'tile-accent'} tile-full`} onClick={onOpen}
        role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter') onOpen() }}>
        <div className={`tile-icon ${offen ? 'tile-icon-amber' : 'tile-icon-accent'}`}>
          <svg viewBox="0 0 24 24" fill="none" stroke={offen ? 'var(--accent-amber)' : 'var(--accent)'} strokeWidth="1.8">
            <path d="M3 7h11v9H3z" />
            <path d="M14 10h4l3 3v3h-7z" />
            <circle cx="7" cy="17.5" r="1.8" />
            <circle cx="17" cy="17.5" r="1.8" />
          </svg>
        </div>
        <div>
          <div className="tile-label">{kachelTitel(data.mein)} <BetaBadge /></div>
          <div className="tile-desc">{kachelText(data.mein)}</div>
        </div>
        <div className="tile-arrow">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 8h10M9 4l4 4-4 4" />
          </svg>
        </div>
      </div>
      {vorgang && (
        <div className="mein-dialog-hinter" role="dialog" aria-modal="true" aria-label={VORGANG_TEXT[vorgang.art]}>
          <div className="mein-dialog">
            <h3>{VORGANG_TEXT[vorgang.art]}</h3>
            <p className="mein-leise">Betriebsmaterial · {datum(vorgang.created_at)}</p>
            {vorgang.vehicle_name && <div>Fahrzeug: {vorgang.vehicle_name}</div>}
            <div>{positionen === 1 ? '1 Position' : `${positionen} Positionen`} zum Durchgehen und Unterschreiben.</div>
            <div className="mein-dialog-knoepfe">
              <button className="btn-secondary" onClick={() => { merkeSpaeter(vorgang.id); setSpaeter(spaeterGewaehlt()) }}>
                Später
              </button>
              <button className="btn-primary" onClick={onOpen}>Jetzt ansehen</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
