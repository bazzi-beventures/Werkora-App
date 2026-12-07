import { OfflineStandBadge } from '../../shared/OfflineStandBadge'
import type { MonteurProject } from '../../shared/projectDetail/types'
import { Wochenplan } from './Wochenplan'
import { filterProjectsBySearch } from './searchProjects'
import { countByTab, projectsForTab, REITER_LABELS, type ProjektReiter } from './projectTabs'
import { ProjektKacheln } from './ProjektKacheln'
import { ProjekteNavBar } from './ProjekteNavBar'
import type { ProjektListe } from './useProjektListe'

// Kachel-Übersicht der Projekte in der Monteur-App — aus ProjekteScreen.tsx gezogen
// (tech-schulden-2026-12.md §6 Charge U Punkt 3). Ansicht, Reiter und Suche bleiben
// State des Screens: sie überleben den Ausflug ins Detail und zurück.

// Zwei Sichten auf dieselben Einsätze: die Kacheln beantworten «welche Aufträge
// habe ich», der Wochenplan «was steht wann an». Der Wochenplan hat den früheren
// Zeitstrahl abgelöst — der zeigte dieselben Projekte als Balken über die Tage,
// ohne Uhrzeit, Termin-Art, Adresse oder Team, und beantwortete damit die Frage
// des Monteurs auf der Baustelle gerade nicht.
export type ViewMode = 'grid' | 'wochenplan'

interface Props {
  logoUrl?: string
  liste: ProjektListe
  userId: string
  /** Tenant-Feature `projects_show_all_to_staff`: hier hängt nur die Beschriftung daran. */
  alleProjekteSichtbar: boolean
  /** Ohne Einsatzplanung keine Termine — dann nur Kacheln, ohne Umschalter. */
  showWochenplan: boolean
  unterwegs: boolean
  viewMode: ViewMode
  setViewMode: (m: ViewMode) => void
  search: string
  setSearch: (s: string) => void
  reiter: ProjektReiter
  setReiter: (r: ProjektReiter) => void
  onSelect: (p: MonteurProject) => void
  onLoggedOut: () => void
  onNavHome: () => void
  onNavArbeitszeit: () => void
  onNavProfile: () => void
}

export function ProjektUebersicht({
  logoUrl, liste, userId, alleProjekteSichtbar, showWochenplan, unterwegs, viewMode, setViewMode,
  search, setSearch, reiter, setReiter, onSelect, onLoggedOut, onNavHome, onNavArbeitszeit, onNavProfile,
}: Props) {
  const { projects, loading, listSnapshotAt, listError } = liste
  // Die Suche läuft über beide Reiter; die Zahlen auf den Reitern zählen die
  // Treffer, damit ein Projekt im anderen Reiter nicht wie «nicht gefunden» aussieht.
  const suchTreffer = filterProjectsBySearch(projects, search)
  const trefferJeReiter = countByTab(suchTreffer)
  const gefilterteProjekte = projectsForTab(suchTreffer, reiter)
  const andererReiter: ProjektReiter = reiter === 'aktuell' ? 'bearbeitet' : 'aktuell'

  return (
    <div className="app-screen">
      <div className="inner-header">
        <div className="inner-title">{alleProjekteSichtbar ? 'Projekte' : 'Meine Projekte'}</div>
        {logoUrl && <img src={logoUrl} alt="Logo" className="header-logo" />}
      </div>

      {!loading && projects.length > 0 && showWochenplan && (
        <div className="projekte-view-toggle">
          <button
            type="button"
            className={`projekte-view-toggle-btn ${viewMode === 'grid' ? 'active' : ''}`}
            onClick={() => setViewMode('grid')}
          >
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8">
              <rect x="2" y="2" width="5" height="5" rx="1"/>
              <rect x="9" y="2" width="5" height="5" rx="1"/>
              <rect x="2" y="9" width="5" height="5" rx="1"/>
              <rect x="9" y="9" width="5" height="5" rx="1"/>
            </svg>
            Kacheln
          </button>
          <button
            type="button"
            className={`projekte-view-toggle-btn ${viewMode === 'wochenplan' ? 'active' : ''}`}
            onClick={() => setViewMode('wochenplan')}
          >
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8">
              <rect x="2" y="3" width="12" height="11" rx="1.5"/>
              <path d="M2 6.5h12M5.5 1.5V4M10.5 1.5V4"/>
            </svg>
            Wochenplan
          </button>
        </div>
      )}

      {viewMode === 'wochenplan' && (
        <Wochenplan projects={projects} userId={userId} onSelect={onSelect} onLoggedOut={onLoggedOut}
          unterwegs={unterwegs} />
      )}

      {/* Suche über Name und Projektnummer. Steht ausserhalb von
          `projekte-grid-scroll`, damit sie beim Scrollen der Kacheln stehen bleibt —
          bei einer langen Liste (Feature `projects_show_all_to_staff`) ist genau das
          der Fall, in dem man sie braucht. Bewusst ohne Mindest-Listenlänge: ein
          Feld, das mal da ist und mal nicht, sucht man beim nächsten Mal zuerst. */}
      {viewMode === 'grid' && !loading && projects.length > 0 && (
        <div className="projekte-reiter" role="tablist" aria-label="Projekte filtern">
          {(['aktuell', 'bearbeitet'] as const).map(r => (
            <button
              key={r}
              type="button"
              role="tab"
              aria-selected={reiter === r}
              className={`projekte-reiter-btn ${reiter === r ? 'active' : ''}`}
              onClick={() => setReiter(r)}
            >
              {REITER_LABELS[r]}
              <span className="projekte-reiter-zahl">{trefferJeReiter[r]}</span>
            </button>
          ))}
        </div>
      )}

      {viewMode === 'grid' && !loading && projects.length > 0 && (
        <div className="projekte-suche">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <circle cx="7" cy="7" r="4.5"/>
            <path d="M10.5 10.5L14 14"/>
          </svg>
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Projekt oder Nummer suchen"
            aria-label="Projekt oder Nummer suchen"
            enterKeyHint="search"
            autoComplete="off"
          />
          {search !== '' && (
            <button
              type="button"
              className="projekte-suche-clear"
              onClick={() => setSearch('')}
              aria-label="Suche leeren"
            >
              ×
            </button>
          )}
        </div>
      )}

      {viewMode === 'grid' && (
      <div className="projekte-grid-scroll">
        {loading && (
          <div className="bericht-loading">Projekte werden geladen…</div>
        )}

        {!loading && listSnapshotAt !== null && <OfflineStandBadge savedAt={listSnapshotAt} />}

        {/* Ehrlicher Fehlerzustand statt eines leeren Normalzustands: «Du bist
            keinem Projekt zugewiesen» stand hier auch dann, wenn bloss das Netz
            fehlte — die einzige Aussage, die sicher falsch war. */}
        {!loading && listError !== null && (
          <div className="projekte-empty">
            {listError}
            <div style={{ marginTop: 12 }}>
              <button
                type="button"
                className="projekte-kontakt-link-btn"
                onClick={liste.neuLaden}
              >
                Erneut versuchen
              </button>
            </div>
          </div>
        )}

        {!loading && listError === null && projects.length === 0 && (
          <div className="projekte-empty">
            {alleProjekteSichtbar
              ? 'Zurzeit gibt es keine offenen Projekte.'
              : 'Du bist keinem Projekt zugewiesen.'}
          </div>
        )}

        {/* Treffer-Null ist nicht dasselbe wie Liste-leer: hier hilft kein
            "erneut versuchen", sondern ein anderer Suchbegriff — oder der andere
            Reiter, wenn das Projekt dort steht. */}
        {!loading && listError === null && projects.length > 0 && gefilterteProjekte.length === 0 && (
          <div className="projekte-empty">
            {search.trim() !== ''
              ? <>Kein Projekt gefunden für «{search.trim()}» unter «{REITER_LABELS[reiter]}».</>
              : reiter === 'aktuell'
                ? 'Zurzeit hast du keine aktuellen Einsätze.'
                : 'Noch keine bearbeiteten offenen Projekte.'}
            <div style={{ marginTop: 12, display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
              {trefferJeReiter[andererReiter] > 0 && (
                <button
                  type="button"
                  className="projekte-kontakt-link-btn"
                  onClick={() => setReiter(andererReiter)}
                >
                  {trefferJeReiter[andererReiter]} unter «{REITER_LABELS[andererReiter]}» zeigen
                </button>
              )}
              {search.trim() !== '' && (
                <button
                  type="button"
                  className="projekte-kontakt-link-btn"
                  onClick={() => setSearch('')}
                >
                  Suche zurücksetzen
                </button>
              )}
            </div>
          </div>
        )}

        {!loading && gefilterteProjekte.length > 0 && (
          <ProjektKacheln projekte={gefilterteProjekte} sucheAktiv={search.trim() !== ''} onSelect={onSelect} />
        )}

      </div>
      )}

      <ProjekteNavBar onNavHome={onNavHome} onNavArbeitszeit={onNavArbeitszeit} onNavProfile={onNavProfile} />
    </div>
  )
}
