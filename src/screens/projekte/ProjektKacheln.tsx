import { KIND_COLORS } from '../kindColors'
import { PROJECT_KIND_LABELS, type MonteurProject, type ProjectKind } from '../../shared/projectDetail/types'
import { fmtTag } from '../../admin/utils/format'
import { formatTimeRange, gruppiereNachTag, namensZaehler, OHNE_TERMIN } from './projektFormat'

// Kacheln der Projektliste, nach Einsatztag gruppiert — aus ProjekteScreen.tsx
// gezogen (tech-schulden-2026-12.md §6 Charge U Punkt 3).

interface Props {
  projekte: MonteurProject[]
  /** Während einer Suche trägt jede Kachel die Projektnummer. */
  sucheAktiv: boolean
  onSelect: (p: MonteurProject) => void
}

export function ProjektKacheln({ projekte, sucheAktiv, onSelect }: Props) {
  // Namen dürfen sich doppeln (zwei Liegenschaften desselben Kunden heissen
  // gleich). Dann — und nur dann — trägt die Kachel zusätzlich die
  // Projektnummer: sonst stehen zwei identische Kacheln untereinander und der
  // Monteur tippt auf gut Glück. Im Normalfall bleibt die Nummer weg, sie ist
  // für ihn keine Information, sondern Rauschen.
  const nameCount = namensZaehler(projekte)
  const groups = gruppiereNachTag(projekte)

  return (
    <div className="projekte-grouped">
      {groups.map(([dateKey, groupProjects]) => (
        <div key={dateKey} className="projekte-group">
          <div className="projekte-group-header">
            <span className="projekte-group-date">
              {dateKey === OHNE_TERMIN ? 'Ohne Termin' : fmtTag(dateKey)}
            </span>
            <span className="projekte-group-line" />
          </div>
          <div className="projekte-group-tiles">
            {groupProjects.map(p => {
              const timeLabel = formatTimeRange(p)
              const kind = (p.kind || 'project') as ProjectKind
              const isInternal = kind !== 'project'
              const tileColor = KIND_COLORS[kind] || KIND_COLORS.project
              return (
                <div key={p.id} className="projekte-tile" onClick={() => onSelect(p)}>
                  <div className="projekte-tile-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke={tileColor} strokeWidth="1.8">
                      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                      <path d="M9 22V12h6v10"/>
                    </svg>
                  </div>
                  {/* Eigener Textblock: die Kachel ist eine Zeile über die
                      volle Breite (Icon | Text | Pfeil), nicht mehr eine
                      von zwei Spalten. */}
                  <div className="projekte-tile-body">
                    <div className="projekte-tile-name">{p.name}</div>
                    {/* Sonst nur bei doppelten Namen. Während einer Suche
                        immer: wer nach einer Nummer sucht, will an der
                        Kachel sehen, dass es die richtige ist. */}
                    {(sucheAktiv || (nameCount.get(p.name) ?? 0) > 1) && p.project_id_text && (
                      <div className="projekte-tile-nummer">Nr. {p.project_id_text}</div>
                    )}
                    <div className="projekte-tile-sub" style={isInternal ? { color: tileColor, fontWeight: 600 } : undefined}>
                      {isInternal
                        ? PROJECT_KIND_LABELS[kind]
                        : (p.art_der_arbeit?.length ? p.art_der_arbeit.join(', ') : (p.customer?.billing_name || p.customer?.name || '—'))}
                    </div>
                    {p.bemerkung && (
                      <div className="projekte-tile-hinweis">⚠ {p.bemerkung}</div>
                    )}
                    {p.start_date && (
                      <div className="projekte-tile-termin">
                        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                          <rect x="1" y="3" width="14" height="12" rx="2"/>
                          <path d="M5 1v3M11 1v3M1 7h14"/>
                        </svg>
                        {timeLabel || fmtTag(p.start_date)}
                      </div>
                    )}
                  </div>
                  <div className="projekte-tile-arrow">
                    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M3 8h10M9 4l4 4-4 4"/>
                    </svg>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
