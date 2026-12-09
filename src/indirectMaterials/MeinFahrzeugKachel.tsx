// Kachel «Mein Fahrzeug» auf der Startseite der Monteur-App (docs/specs/indirect-materials.md §8).
// Erscheint nur, wenn der Person etwas zugeteilt ist oder eine Bestätigung oder Inventur auf
// sie wartet; was ansteht, färbt sie wie eine Aufgabe (amber), sonst ist sie ruhig.
import type { UserInfo } from '../api/auth'
import { BetaBadge } from '../shared/BetaBadge'
import { kachelText, kachelTitel, stehtAn } from './meinModell'
import { useMeinFahrzeug } from './useMeinFahrzeug'

export function MeinFahrzeugKachel({ user, onOpen }: { user: UserInfo; onOpen: () => void }) {
  const { data } = useMeinFahrzeug(user)
  if (!data?.mein.hat_etwas) return null
  const offen = stehtAn(data.mein)
  return (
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
  )
}
