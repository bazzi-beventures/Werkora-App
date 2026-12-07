// Die Wege in den Rapport und wieder hinaus — Chat-Rapport, Offline-Formular und
// der Rücksprung ins Projekt. Aus App.tsx gezogen (Charge U Punkt 3).
import { useCallback, useState } from 'react'
import type { UserInfo } from '../api/auth'
import { cancelReport } from '../api/chat'
import type { PendingRapport } from '../api/rapportQueue'
import { clearDraft, loadDraft } from '../chat/rapportDraft'
import { confirmLeaveRapport, discardPrompt, planRapportStart } from '../chat/rapportStart'
import { gespeicherteUserId } from './gespeicherteIdentitaet'
import type { Navigation } from './useNavigation'

export interface RapportProjekt { id: string; name: string; workTypes?: string[] }

export function useRapportWege(user: UserInfo | null, { go, screenRef }: Navigation) {
  // Projekt des Offline-Formulars (docs/specs/offline-modus.md §4.5). Getrennt
  // von `rapportInitialProject`: das gehört dem Chat und trägt seinen eigenen
  // Lebenszyklus (Startnachricht, Entwurf, Rückfrage beim Neustart).
  const [offlineRapportProject, setOfflineRapportProject] = useState<RapportProjekt | null>(null)
  // Der wartende Rapport, der gerade bearbeitet wird (statt eines neuen) —
  // docs/specs/offline-modus.md §4.5.5.
  const [offlineRapportResume, setOfflineRapportResume] = useState<PendingRapport | null>(null)
  // Projekt, das die Projektliste beim nächsten Öffnen gleich aufschlagen soll.
  const [projekteOpenId, setProjekteOpenId] = useState<string | null>(null)
  const [rapportInitialMessage, setRapportInitialMessage] = useState<string | null>(null)
  const [rapportInitialProject, setRapportInitialProject] = useState<string | null>(null)
  // Leistungsart des Projekts, mit dem der Chat gestartet wurde. Nur für den
  // Ausweg ins Offline-Formular (Spec §4.5.2): ohne sie schickte das Formular
  // `art_der_arbeit: []`, und der Server läse das als «der Monteur hat alles
  // abgewählt» statt als «nichts gesagt» — die Vorbelegung des Projekts wäre weg.
  const [rapportProjectWorkTypes, setRapportProjectWorkTypes] = useState<string[]>([])
  // Die id desselben Projekts. Sie ist die massgebliche Angabe an den Server: der
  // Name ist nicht eindeutig (zwei Liegenschaften desselben Kunden dürfen gleich
  // heissen), und mit ihm allein band der Rapport gar nicht.
  const [rapportInitialProjectId, setRapportInitialProjectId] = useState<string | null>(null)

  // Verlassen des Rapport-Chats: erst fragen, wenn dort etwas offen ist.
  //
  // Der Guard sitzt hier und nicht im ChatScreen, aus zwei Gründen: Erstens laufen
  // ALLE Ausgänge über diese Stelle (die Nav-Callbacks in MitarbeiterScreens und der
  // popstate-Handler in useZurueckKnopf). Zweitens ist `useBackButton` dafür
  // untauglich — `consumeBack()` POPPT den obersten Handler, ein dauerhaft aktiver
  // Guard würde also genau einmal warnen und beim zweiten Zurück-Druck durchfallen.
  //
  // Der Entwurf kommt aus dem localStorage statt aus dem ChatScreen-State: dort steht
  // er ohnehin (saveDraft läuft bei jeder Zustandsänderung), und `startRapport` unten
  // liest ihn genauso. Zwischen der letzten Eingabe und dem Tippen auf «Home» liegen
  // immer mehrere Frames — der gespeicherte Stand ist aktuell.
  const leaveRapport = useCallback((next: () => void) => {
    if (screenRef.current !== 'rapport') { next(); return }
    const userId = user?.authorized_user_id ?? gespeicherteUserId() ?? ''
    if (confirmLeaveRapport(userId ? loadDraft(userId, Date.now()) : null)) next()
  }, [user, screenRef])

  // «Rapport erstellen» aus dem Projekt-Detail. Der Knopf startete früher immer einen
  // neuen Rapport — wartete im Chat noch einer auf «Speichern», war er damit weg
  // (Client-State überschrieben, Server-Puffer beim nächsten log_report ersetzt).
  // Das trifft, wer zwischendurch aufs Projekt schaut: der Projekt-Detail hat keinen
  // eigenen Weg zurück in den laufenden Rapport, dieser Knopf sieht danach aus.
  async function startRapport(project: RapportProjekt) {
    setRapportProjectWorkTypes(project.workTypes ?? [])
    const projectName = project.name
    const userId = user?.authorized_user_id ?? gespeicherteUserId() ?? ''
    const plan = planRapportStart(userId ? loadDraft(userId, Date.now()) : null, projectName)

    if (plan.kind === 'resume') { go('rapport'); return }

    if (plan.kind === 'confirm-discard') {
      if (!window.confirm(discardPrompt(plan.pendingProject, projectName, plan.saved))) {
        go('rapport')   // Abbrechen → zurück in den laufenden/gespeicherten Rapport
        return
      }
      // Verwerfen heisst auch server-seitig aufräumen: sonst hängt der alte
      // Gesprächsverlauf im neuen Rapport und der Bot fragt Beantwortetes erneut.
      // Nur beim SCHWEBENDEN Rapport: ist er längst gespeichert, hat der Server dort
      // nichts mehr liegen (confirm_report räumt beim Speichern selbst auf) — der
      // Aufruf wäre ein Rundgang ins Leere.
      if (!plan.saved) {
        try { await cancelReport() } catch { /* best-effort — der Neustart zählt */ }
      }
    }

    // Entwurf in JEDEM Fall wegräumen, nicht nur beim ausdrücklichen Verwerfen.
    // Ein Entwurf, den `planRapportStart` durchgewinkt hat, ist nicht leer: er trägt
    // den Gesprächsverlauf des abgeschlossenen Rapports (und nach einem
    // `no_pending_report` sogar den eines toten). Blieb er stehen, öffnete der neue
    // Rapport mit dem alten Chat — genau der Fall «ich will einen neuen Rapport und
    // es zieht einen anderen rein».
    if (userId) clearDraft(userId)

    // Projekt zusätzlich als eigene Felder, nicht nur im Text: der Server bindet
    // den Rapport daran (Stammdaten-Abgleich statt Wort-Erkennung), damit spätere
    // Nachrichten — "8 Stunden für Peter" — den Auftrag nicht mehr wechseln können.
    // Die id ist dabei die verbindliche Angabe; der Name geht nur mit, damit ein
    // alter Server ihn weiterhin auswertet.
    setRapportInitialProject(projectName)
    setRapportInitialProjectId(project.id)
    setRapportInitialMessage(`Neuer Rapport für Projekt "${projectName}"`)
    go('rapport')
  }

  function openRapportFormular(project: RapportProjekt) {
    setOfflineRapportResume(null)
    setOfflineRapportProject(project)
    go('rapportOffline')
  }

  // Einen wartenden Rapport im Offline-Formular weiterbearbeiten statt neu anfangen.
  function formularFortsetzen(project: RapportProjekt, entry: PendingRapport) {
    setOfflineRapportResume(entry)
    setOfflineRapportProject(project)
    go('rapportOffline')
  }

  // Ausweg aus dem Chat, wenn nichts durchkommt (Spec §4.5.2): mit der
  // Leistungsart, mit der der Chat gestartet wurde.
  function chatInsFormular(project: { id: string; name: string }) {
    setOfflineRapportResume(null)
    setOfflineRapportProject({ ...project, workTypes: rapportProjectWorkTypes })
    go('rapportOffline')
  }

  // Zurück ins PROJEKT, nicht in die Liste: dort steht die Karte mit dem
  // wartenden Rapport, die der Abschluss gerade versprochen hat («wartet
  // auf dem Gerät»). In der Liste sähe der Monteur davon nichts.
  function formularVerlassen(project: RapportProjekt) {
    setProjekteOpenId(project.id)
    setOfflineRapportProject(null); setOfflineRapportResume(null); go('projekte')
  }

  function startnachrichtVerbraucht() {
    setRapportInitialMessage(null)
    setRapportInitialProject(null)
    setRapportInitialProjectId(null)
  }

  const projektGeoeffnet = useCallback(() => setProjekteOpenId(null), [])

  return {
    offlineRapportProject, offlineRapportResume, projekteOpenId,
    rapportInitialMessage, rapportInitialProject, rapportInitialProjectId,
    leaveRapport, startRapport, openRapportFormular, formularFortsetzen, chatInsFormular, formularVerlassen,
    startnachrichtVerbraucht, projektGeoeffnet,
  }
}

export type RapportWege = ReturnType<typeof useRapportWege>
