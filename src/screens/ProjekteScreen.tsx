import { useEffect, useState } from 'react'
import { OfflineStandBadge } from '../shared/OfflineStandBadge'
import type { PendingRapport } from '../api/rapportQueue'
import { useOnline } from '../shared/useOnline'
import { useConnectionDown } from '../shared/useConnectionDown'
import { useBackButton } from '../shared/backButton'
import { SK } from '../api/storageKeys'
import { UnterwegsKnopf } from './projekte/UnterwegsKnopf'
import { hasWerkzeug, terminIstHeute } from '../api/serviceBegleitung'
import { todayISO } from '../api/schedule'
import type { ProjektReiter } from './projekte/projectTabs'
import { hasModule, isFeatureEnabled, rapportFormularOffen } from '../api/modules'
import { useRapportClockInBlocked } from '../shared/rapportClockIn'
import type { UserInfo } from '../api/auth'
import { KIND_COLORS } from './kindColors'
import { PROJECT_KIND_LABELS, type MonteurProject, type ProjectKind } from '../shared/projectDetail/types'
import { formatGeruestfaecher } from '../shared/geruestfaecher'
import { formatDateRange, formatTimeRange } from './projekte/projektFormat'
import { rapportSperrgrund } from './projekte/rapportRegeln'
import { useProjektListe } from './projekte/useProjektListe'
import { useProjektDetail } from './projekte/useProjektDetail'
import { useRapportAktionen } from './projekte/useRapportAktionen'
import { useProjektDateien } from './projekte/useProjektDateien'
import { useKommentarEntwurf } from './projekte/useKommentarEntwurf'
import { useKundenEmail } from './projekte/useKundenEmail'
import { useAufgaben } from './projekte/useAufgaben'
import { useWartendeRapporte } from './projekte/useWartendeRapporte'
import { AufgabenKarte } from './projekte/AufgabenKarte'
import { WartendeRapporteKarte } from './projekte/WartendeRapporteKarte'
import { RapportStartKnopf } from './projekte/RapportStartKnopf'
import { RapporteKarte } from './projekte/RapporteKarte'
import { ProjektInfosKarte } from './projekte/ProjektInfosKarte'
import { KontakteKarte } from './projekte/KontakteKarte'
import { DateienKarten } from './projekte/DateienKarten'
import { KommentareKarte } from './projekte/KommentareKarte'
import { ProjekteNavBar } from './projekte/ProjekteNavBar'
import { ProjektUebersicht, type ViewMode } from './projekte/ProjektUebersicht'

// Projekte der Monteur-App: Kachel-Übersicht (bzw. Wochenplan) und Projekt-Detail.
//
// Alles, was der Monteur am Projekt sieht, teilt sich die Form mit der
// Verwaltungs-Ansicht (Charge H5): Kontakte, Kunden-Embed, Dateien, Kommentare
// und die Kategorie-Beschriftungen stehen in shared/projectDetail/types, die
// Datei-Aufrufe in api/projectFiles — dort mit `/pwa` statt `/pwa/admin` davor.
//
// Geschnitten mit Charge U Punkt 3 (tech-schulden-2026-12.md §6, Schnittvorschlag
// refactoring-folgethemen.md §4): Laden und Aktionen liegen als Hooks, die Karten als
// Komponenten in screens/projekte/, die Regeln rein in projektFormat.ts und
// rapportRegeln.ts. Hier bleiben die Weiche Liste/Detail und der Zustand, der den
// Ausflug ins Detail und zurück überlebt — deshalb rufen alle Hooks HIER auf, vor dem
// ersten `return`, und die Karten sind reine Darstellung.

type Project = MonteurProject

interface Props {
  logoUrl?: string
  // Für die Feature-Abfrage (heute: `teilrapport`). Nullable wie in App.tsx —
  // ohne User keine Bedienelemente, die an einem Flag hängen.
  user: UserInfo | null
  onNavHome: () => void
  // Projekt für «Rapport erstellen» — mit der id, nicht nur dem Namen: zwei
  // Liegenschaften desselben Kunden dürfen gleich heissen, und der Monteur hat hier
  // eine konkrete davon vor sich. Nur der Name liesse die Zuordnung wieder offen.
  onStartRapport: (project: { id: string; name: string; workTypes: string[] }) => void
  /** Projekt, das beim Öffnen des Screens gleich aufgeschlagen wird. Der Rückweg
   *  aus dem Offline-Formular: dort steht die Karte mit dem wartenden Rapport,
   *  und die soll der Monteur sehen, statt in der Liste zu landen. */
  openProjectId?: string | null
  /** Aufgeschlagen — der Aufrufer räumt seinen Merker weg, damit ein späteres
   *  Zurück nicht erneut aufschlägt. */
  onProjectOpened?: () => void
  /** Ohne Netz führt derselbe Knopf ins Offline-Formular statt in den Chat
   *  (docs/specs/offline-modus.md §4.5.2). Fehlt der Handler oder ist das
   *  Feature aus, bleibt der Knopf offline gesperrt wie bisher. */
  onStartOfflineRapport?: (project: { id: string; name: string; workTypes: string[] }) => void
  /** Einen wartenden Rapport zurück ins Formular holen — der Weg aus der Karte,
   *  wenn der Server ihn abgelehnt hat (§4.5.5). Ohne ihn wäre ein einmal
   *  abgelehnter Rapport dauerhaft unzustellbar. */
  onEditOfflineRapport?: (project: { id: string; name: string }, entry: PendingRapport) => void
  onNavArbeitszeit: () => void
  onNavProfile: () => void
  onLoggedOut: () => void
}

export default function ProjekteScreen({ logoUrl, user, onNavHome, onStartRapport, onStartOfflineRapport, onEditOfflineRapport, openProjectId, onProjectOpened, onNavArbeitszeit, onNavProfile, onLoggedOut }: Props) {
  // Teilrapport (docs/specs/teilrapport.md §6.2): das Flag schaltet den
  // Bündeln-Knopf. Die Badges hängen NICHT daran — sie beschreiben den Zustand der
  // Daten, und ein abgeschaltetes Flag darf einen gebündelten Rapport nicht
  // aussehen lassen wie einen gewöhnlichen.
  const teilrapportEnabled = isFeatureEnabled(user, 'teilrapport')
  // Stempel-Pflicht (Feature `rapport_nur_eingestempelt`): ausgestempelt bleibt der
  // Rapport-Knopf grau. Anders als `rapport_blocked` hängt das nicht am Projekt,
  // sondern am Benutzer — dieselbe Sperre gilt deshalb für jedes Projekt.
  const stempelBlocked = useRapportClockInBlocked(user)
  const [selected, setSelected] = useState<Project | null>(null)
  // Netzstatus als State, damit die Sperren aus §4.1 der Spec beim Wechsel
  // umschalten statt bis zum nächsten Render stehen zu bleiben.
  const online = useOnline()
  // «Kein Durchkommen» statt «Browser sagt offline»: in der Tiefgarage mit einem
  // Balken Empfang meldet der Browser online, und kein Request geht raus — genau
  // der Fall, für den der Offline-Rapport gebaut ist (Spec §4.5.2).
  const verbindungWeg = useConnectionDown()
  // Der Snapshot ist pro Mitarbeiter geschlüsselt. Die id kommt aus dem
  // localStorage statt aus `user`: der erste Render hat noch keinen User, die
  // Projektliste lädt aber sofort.
  const userId = user?.authorized_user_id ?? localStorage.getItem(SK.AUTHORIZED_USER_ID) ?? ''
  const liste = useProjektListe(userId, onLoggedOut)
  const { projects, setProjects } = liste
  // Zurück aus dem Projekt-Detail führt in die Liste, nicht aus dem Screen heraus.
  // Einmaliger Handler genügt: `setSelected(null)` schliesst das Detail immer, und
  // beim nächsten Öffnen registriert der Hook neu.
  useBackButton(selected !== null, () => setSelected(null))
  // Offline-Rapport (docs/specs/offline-modus.md §4.5): derselbe Knopf, anderer
  // Weg. Ohne Feature (oder ohne Handler) bleibt es beim bisherigen Verhalten —
  // der Chat braucht Netz, also ist der Knopf offline gesperrt.
  const offlineRapportMoeglich =
    !!onStartOfflineRapport && rapportFormularOffen(user)
  // Führt der Knopf gerade ins Formular statt in den Chat? Das ist die eine
  // Frage, an der Beschriftung, Sperre und Ziel hängen — deshalb einmal
  // beantwortet und dreimal benutzt.
  const offlineWeg = offlineRapportMoeglich && (!online || verbindungWeg)
  const rapportBlockReason = rapportSperrgrund({
    projektGesperrt: !!selected?.rapport_blocked, stempelBlocked, online, offlineWeg,
  })
  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  // Suche über Name und Projektnummer — ohne Tenant-Feature, also bei jedem
  // Mandanten da (siehe projekte/searchProjects.ts). Nur die Kachel-Ansicht
  // filtert damit; der Wochenplan ist eine Kalender-Darstellung, in der eine
  // ausgedünnte Woche mehr verwirrt als hilft.
  const [search, setSearch] = useState('')
  // Tenant-Feature: die Liste zeigt alle offenen Projekte des Mandanten, nicht nur
  // die eigenen Einsätze (Server-seitig, agents/routers/admin_projects.py). Hier
  // hängt nur die Beschriftung daran — "Meine Projekte" und "Du bist keinem Projekt
  // zugewiesen" wären damit schlicht falsch.
  const alleProjekteSichtbar = isFeatureEnabled(user, 'projects_show_all_to_staff')
  // Reiter «Aktuell» / «Bearbeitet» (projekte/projectTabs.ts). Für jeden Mandanten,
  // ohne Feature: Vergangenes soll der Monteur wiederfinden — Fotos nachreichen,
  // Rapport ansehen —, ohne dass es die heutigen Einsätze zuschüttet.
  const [reiter, setReiter] = useState<ProjektReiter>('aktuell')
  // Ohne Einsatzplanung gibt es keine Termine — dann bleibt es bei den Kacheln,
  // und der Umschalter entfällt ganz (die Route /pwa/schedule/week ist ebenso gated).
  const showWochenplan = hasModule(user, 'scheduling')

  // Detail: Dateien, Kommentare, Aufgaben und Rapporte. Nur die ID zählt:
  // setSelected(prev => withEmail(prev)) & Co. erzeugen neue Objekte desselben
  // Projekts, die Dateien, Kommentare und Entwurf nicht verwerfen dürfen.
  const selectedId = selected?.id
  const detail = useProjektDetail(selectedId, userId, teilrapportEnabled)
  const { files, setFiles, comments, setComments, tasks, setTasks, reports, bundleable, loadingDetail, detailSnapshotAt } = detail
  const rapportAktionen = useRapportAktionen({ selected, detail, teilrapportEnabled, onLoggedOut, onStartRapport })
  const dateien = useProjektDateien(selectedId, setFiles)
  const kommentar = useKommentarEntwurf(selectedId, userId, setComments)
  const kundenEmail = useKundenEmail({
    selected, userId, setProjects, setSelected, onLoggedOut, ladeSchluessel: detail.ladeSchluessel,
  })
  const toggleTask = useAufgaben(selectedId, userId, tasks, setTasks)
  const wartend = useWartendeRapporte(selectedId, userId, detail.detailReloadNonce, online, detail.neuLaden)

  // Netz zurück, Screen zeigt noch Snapshot oder Fehlerzustand → sofort frisch
  // laden. Ohne das bliebe der «Offline — Stand …»-Badge stehen, bis der Screen
  // neu geöffnet wird — eine Ansicht, die «offline» behauptet, während das Gerät
  // längst wieder Empfang hat. Feuert nur beim Umschalten von offline auf online
  // (Abhängigkeit ist allein `online`), also kein Reload-Loop bei Dauerfehlern.
  useEffect(() => {
    if (!online) return
    if (liste.listSnapshotAt !== null || liste.listError !== null) liste.neuLaden()
    if (detailSnapshotAt !== null) detail.neuLaden()
    // Nur der Wechsel auf online soll neu laden (siehe oben); Fehler und Stand
    // sind Momentaufnahme — als Deps gäben sie bei Dauerfehlern eine Schleife.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online])

  // Ein von aussen gewünschtes Projekt aufschlagen (Rückweg aus dem
  // Offline-Formular). Läuft, sobald die Liste steht — offline kommt sie aus dem
  // Lesepaket, der Rückweg funktioniert also auch ohne Netz.
  useEffect(() => {
    if (!openProjectId || selected) return
    const treffer = projects.find(p => String(p.id) === String(openProjectId))
    if (!treffer) return
    setSelected(treffer)
    onProjectOpened?.()
  }, [openProjectId, projects, selected, onProjectOpened])

  // ── Kachel-Übersicht ────────────────────────────────────────
  if (!selected) {
    return (
      <ProjektUebersicht
        logoUrl={logoUrl} liste={liste} userId={userId} alleProjekteSichtbar={alleProjekteSichtbar}
        showWochenplan={showWochenplan} unterwegs={hasWerkzeug(user, 'unterwegs_meldung')}
        viewMode={viewMode} setViewMode={setViewMode} search={search} setSearch={setSearch}
        reiter={reiter} setReiter={setReiter} onSelect={setSelected} onLoggedOut={onLoggedOut}
        onNavHome={onNavHome} onNavArbeitszeit={onNavArbeitszeit} onNavProfile={onNavProfile}
      />
    )
  }

  // ── Detail-Ansicht ──────────────────────────────────────────
  const kind = (selected.kind || 'project') as ProjectKind
  return (
    <div className="app-screen">
      <div className="inner-header">
        <div className="back-btn" onClick={() => setSelected(null)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 12H5M12 19l-7-7 7-7"/>
          </svg>
        </div>
        <div className="inner-title">{selected.name}</div>
        {logoUrl && <img src={logoUrl} alt="Logo" className="header-logo" />}
      </div>

      <div className="projekte-detail-scroll">
        {detailSnapshotAt !== null && <OfflineStandBadge savedAt={detailSnapshotAt} />}

        {/* Projektnummer: im Detail immer sichtbar, nicht nur bei Namensdopplung.
            Sie ist die Antwort, die der Rapport-Bot bei mehrdeutigem Namen
            verlangt — der Monteur muss sie irgendwo nachschlagen können. */}
        {selected.project_id_text && (
          <div className="projekte-detail-nummer">Projekt-Nr. {selected.project_id_text}</div>
        )}

        {kind !== 'project' ? (
          <div className="projekte-detail-badge-row">
            <span
              className="projekte-detail-badge"
              style={{ background: KIND_COLORS[kind], color: '#fff' }}
            >
              {PROJECT_KIND_LABELS[kind]}
            </span>
          </div>
        ) : selected.art_der_arbeit?.length ? (
          <div className="projekte-detail-badge-row">
            {selected.art_der_arbeit.map(art => (
              <span key={art} className="projekte-detail-badge">{art}</span>
            ))}
          </div>
        ) : null}

        {/* Bemerkung — rot hervorgehoben */}
        {selected.bemerkung && (
          <div className="projekte-detail-card" style={{ background: 'var(--accent-red-dim)', border: '1.5px solid var(--accent-red)' }}>
            <div className="projekte-detail-title" style={{ color: '#c53030' }}>Hinweis</div>
            <div style={{ fontSize: 14, color: '#c53030', fontWeight: 500, whiteSpace: 'pre-wrap' }}>
              {selected.bemerkung}
            </div>
          </div>
        )}

        {!loadingDetail && tasks.length > 0 && <AufgabenKarte tasks={tasks} onToggle={toggleTask} />}

        {/* Gerüstfächer — `?? []`: Offline-Snapshots von vor 20260930 kennen das Feld nicht */}
        {(selected.geruestfaecher ?? []).length > 0 && (
          <div className="projekte-detail-card">
            <div className="projekte-detail-title">
              {(selected.geruestfaecher ?? []).length === 1 ? 'Gerüstfach' : 'Gerüstfächer'}
            </div>
            <div style={{ fontSize: 22, fontWeight: 700 }}>
              {formatGeruestfaecher(selected.geruestfaecher)}
            </div>
          </div>
        )}

        {wartend.wartendeRapporte.length > 0 && (
          <WartendeRapporteKarte
            wartend={wartend}
            onBearbeiten={onEditOfflineRapport
              ? r => onEditOfflineRapport({ id: String(selected.id), name: selected.name }, r)
              : undefined}
          />
        )}

        {/* AUSSERHALB der Karte: nach einem erfolgreichen «Jetzt senden» ist
            die Karte weg — und mit ihr wäre die Meldung weg, gerade die
            wichtige («die Unterschrift wurde nicht angenommen»). */}
        {wartend.rapportMeldung && (
          <div className="offline-rapport-karte-meldung">{wartend.rapportMeldung}</div>
        )}

        <RapportStartKnopf
          sperrgrund={rapportBlockReason}
          offlineWeg={offlineWeg}
          onClick={() => {
            // Leistungsart des Projekts als Vorbelegung — für beide Wege: der
            // Chat kann später ins Formular wechseln und braucht sie dann.
            const project = {
              id: String(selected.id),
              name: selected.name,
              workTypes: selected.art_der_arbeit ?? [],
            }
            if (offlineWeg) onStartOfflineRapport!(project)
            else onStartRapport(project)
          }}
        />

        {!loadingDetail && reports.length > 0 && (
          <RapporteKarte
            reports={reports} bundleable={bundleable} teilrapportEnabled={teilrapportEnabled}
            online={online} aktionen={rapportAktionen} onLoggedOut={onLoggedOut}
          />
        )}

        <ProjektInfosKarte selected={selected} online={online} email={kundenEmail} />

        {/* Einsatz-Termin */}
        {selected.start_date && (
          <div className="projekte-detail-card projekte-detail-card-accent">
            <div className="projekte-detail-title">Einsatz</div>
            <div className="projekte-detail-termin-date">
              {formatDateRange(selected)}
              {formatTimeRange(selected) && ` · ${formatTimeRange(selected)}`}
            </div>
            {selected.next_appointment_id && hasWerkzeug(user, 'unterwegs_meldung')
              && terminIstHeute(selected.start_date, selected.end_date, todayISO()) && (
              <UnterwegsKnopf appointmentId={selected.next_appointment_id} />
            )}
          </div>
        )}

        {(selected.kontakte ?? []).length > 0 && <KontakteKarte kontakte={selected.kontakte} />}

        {!loadingDetail && (
          <DateienKarten files={files} projectId={selected.id} online={online} dateien={dateien} />
        )}

        {!loadingDetail && <KommentareKarte comments={comments} online={online} entwurf={kommentar} />}
      </div>

      <ProjekteNavBar onNavHome={onNavHome} onNavArbeitszeit={onNavArbeitszeit} onNavProfile={onNavProfile} />
    </div>
  )
}
