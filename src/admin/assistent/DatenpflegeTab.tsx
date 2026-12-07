import { useState } from 'react'
import type { Art } from '../../api/datenpflege'
import type { AdminScreen } from '../useAdminNav'
import Datenleichen from './Datenleichen'
import DublettenGruppe from './DublettenGruppe'
import { JournalListe } from './Rueckgaengig'
import { useDatenleichen, useDubletten } from './useDatenpflege'
import './datenpflege.css'

/**
 * Reiter «Datenpflege» im Assistenten — docs/specs/assistent-datenpflege.md §7.
 * Dasselbe, was der Chat als Karte zeigt, hier als ganze Liste: doppelte Kunden,
 * doppelte Projekte, Datenleichen und das Protokoll mit «Rückgängig».
 */

type Bereich = 'kunden' | 'projekte' | 'leichen' | 'protokoll'

const LABEL: Record<Bereich, string> = {
  kunden: 'Doppelte Kunden',
  projekte: 'Doppelte Projekte',
  leichen: 'Veraltetes',
  protokoll: 'Protokoll',
}

type Nav = (screen: AdminScreen, id?: string) => void

function Dubletten({ art, onNav }: { art: Art; onNav: Nav }) {
  const q = useDubletten(art)
  if (q.isPending) return <div className="as-muted">Sucht…</div>
  if (q.isError) return <div className="as-hinweis" role="alert">Die Suche ging nicht — bitte später nochmals.</div>
  if (q.data.gruppen.length === 0) {
    return <div className="as-muted">Keine doppelten {art === 'projekt' ? 'Projekte' : 'Kunden'} gefunden.</div>
  }
  return (
    <div className="dp-abschnitt">
      {art === 'projekt' && (
        <p className="as-muted">
          Wähle das Hauptprojekt. Dateien, Kommentare, Termine, Rapporte, Stunden, Offerten und Rechnungen des anderen
          Projekts ziehen dorthin um; das andere wird archiviert.
        </p>
      )}
      {q.data.gruppen.map(g => <DublettenGruppe key={g.schluessel} art={art} gruppe={g} onNav={onNav} />)}
    </div>
  )
}

function Leichen({ onNav }: { onNav: Nav }) {
  const q = useDatenleichen()
  if (q.isPending) return <div className="as-muted">Sucht…</div>
  if (q.isError) return <div className="as-hinweis" role="alert">Die Suche ging nicht — bitte später nochmals.</div>
  if (q.data.gruppen.length === 0) return <div className="as-muted">Nichts Veraltetes gefunden.</div>
  return <Datenleichen gruppen={q.data.gruppen} aktionLabel={q.data.aktion_label} onNav={onNav} />
}

export default function DatenpflegeTab({ onNav }: { onNav: Nav }) {
  const [bereich, setBereich] = useState<Bereich>('kunden')
  return (
    <div className="dp-tab">
      <div className="as-umschalter" role="group" aria-label="Bereich">
        {(Object.keys(LABEL) as Bereich[]).map(b => (
          <button key={b} type="button" aria-pressed={bereich === b}
                  className={`admin-btn admin-btn-sm ${bereich === b ? 'admin-btn-primary' : 'admin-btn-secondary'}`}
                  onClick={() => setBereich(b)}>
            {LABEL[b]}
          </button>
        ))}
      </div>
      {bereich === 'kunden' && <Dubletten key="kunde" art="kunde" onNav={onNav} />}
      {bereich === 'projekte' && <Dubletten key="projekt" art="projekt" onNav={onNav} />}
      {bereich === 'leichen' && <Leichen onNav={onNav} />}
      {bereich === 'protokoll' && <JournalListe />}
    </div>
  )
}
