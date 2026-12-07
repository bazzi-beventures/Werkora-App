// Befunde der Ferienplanung als Chips (docs/specs/ferienplanung.md §4.6, §7.1).
// Hart = rot, weich = orange. Fremde Absenzen erscheinen nur mit Name und
// «genehmigt/beantragt» — nie mit Typ (das liefert der Server gar nicht).
import type { Befund } from '../../api/admin/ferienplanung'
import './ferienplanung.css'
import { befundText } from './befundText'

export function BefundListe({ befunde }: { befunde?: Befund[] }) {
  if (!befunde || befunde.length === 0) return null
  return (
    <div className="ferien-befunde" data-testid="ferien-befunde">
      {befunde.map((b, i) => (
        <span key={`${b.regel_id ?? b.art}-${i}`} title={befundText(b)}
          className={`ferien-befund ferien-befund-${b.haerte === 'hart' ? 'hart' : 'weich'}`}>
          {b.haerte === 'hart' ? '⛔' : '⚠'} {befundText(b)}
        </span>
      ))}
    </div>
  )
}
