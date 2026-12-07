import type { Nachricht } from '../../api/assistent'
import type { AdminScreen } from '../useAdminNav'
import Datenleichen from './Datenleichen'
import { datenleichenVon, dublettenVon } from './datenpflegeLogik'
import DublettenGruppe from './DublettenGruppe'
import './datenpflege.css'

/**
 * Karten der Datenpflege im Chat — docs/specs/assistent-datenpflege.md §7. Der
 * Assistent findet nur; ausgeführt wird hier, nach Klick und Bestätigung.
 */

type Nav = (screen: AdminScreen, id?: string) => void

export function DublettenKarte({ nachricht, onNav }: { nachricht: Nachricht; onNav: Nav }) {
  const { art, gruppen, total } = dublettenVon(nachricht)
  if (gruppen.length === 0) return null
  return (
    <div className="as-karte">
      <div className="as-karte-titel">
        {art === 'projekt' ? 'Doppelte Projekte' : 'Doppelte Kunden'}
        {total > gruppen.length && <span className="as-muted"> · {gruppen.length} von {total}, alle im Reiter «Datenpflege»</span>}
      </div>
      {gruppen.map((g, i) => <DublettenGruppe key={g.schluessel ?? i} art={art} gruppe={g} onNav={onNav} />)}
    </div>
  )
}

export function DatenleichenKarte({ nachricht, onNav }: { nachricht: Nachricht; onNav: Nav }) {
  const { gruppen, aktionLabel, total } = datenleichenVon(nachricht)
  if (gruppen.length === 0) return null
  return (
    <div className="as-karte">
      <div className="as-karte-titel">Veraltet oder unvollständig · {total}</div>
      <Datenleichen gruppen={gruppen} aktionLabel={aktionLabel} onNav={onNav} />
    </div>
  )
}
