// Aktionen der Rapport-Karte im Projekt-Detail der Monteur-App: PDF öffnen, eigenen
// Fehleintrag löschen, Unterschrift nachtragen, bündeln (Gesamtrapport), «Weiterer
// Einsatz», Bündelung auflösen — aus ProjekteScreen.tsx gezogen
// (tech-schulden-2026-12.md §6 Charge U Punkt 3), Verhalten unverändert.
import { useEffect, useState } from 'react'
import { ApiError } from '../../api/client'
import {
  createAggregateReport, deleteOwnRapport, dissolveAggregateReport, downloadRapportPdf,
  fetchBundleableReports, fetchProjectReports, markReportPartial, type ProjectReport,
} from '../../api/chat'
import type { MonteurProject } from '../../shared/projectDetail/types'
import { fmtTag } from '../../admin/utils/format'
import type { ProjektDetail } from './useProjektDetail'

export interface RapportAktionen {
  deletingReportId: number | null
  openingReportId: number | null
  /** Unterschrift nachtragen: der Kunde ist beim Abschluss auf der Baustelle oft
   *  nicht greifbar, im Chat lässt sich der Schritt überspringen — und der Rapport
   *  blieb danach unsigniert liegen, also unverrechenbar. Ein Rapport zur Zeit, sonst
   *  hat der Monteur zwei Unterschriftsfelder untereinander. */
  signingReportId: number | null
  setSigningReportId: (id: number | null) => void
  markingPartialId: number | null
  /** Bündeln (docs/specs/teilrapport.md §6.2): `null` = Dialog zu, sonst die
   *  angehakten IDs. */
  aggregateSelection: number[] | null
  setAggregateSelection: React.Dispatch<React.SetStateAction<number[] | null>>
  aggregating: boolean
  dissolvingId: number | null
  aggregateError: string | null
  setAggregateError: (e: string | null) => void
  openPdf: (r: ProjectReport) => Promise<void>
  deleteOwn: (r: ProjectReport) => Promise<void>
  aggregate: () => Promise<void>
  addNextEinsatz: (r: ProjectReport) => Promise<void>
  dissolve: (r: ProjectReport) => Promise<void>
  /** Nach dem Unterschriftsfeld: die Zeile lokal auf «unterschrieben» setzen. */
  unterschriftFertig: (reportId: number, justSigned: boolean) => void
}

interface Optionen {
  selected: MonteurProject | null
  detail: Pick<ProjektDetail, 'setReports' | 'setBundleable' | 'ladeSchluessel'>
  teilrapportEnabled: boolean
  onLoggedOut: () => void
  onStartRapport: (project: { id: string; name: string; workTypes: string[] }) => void
}

export function useRapportAktionen({
  selected, detail, teilrapportEnabled, onLoggedOut, onStartRapport,
}: Optionen): RapportAktionen {
  const { setReports, setBundleable, ladeSchluessel } = detail
  const [deletingReportId, setDeletingReportId] = useState<number | null>(null)
  const [openingReportId, setOpeningReportId] = useState<number | null>(null)
  const [signingReportId, setSigningReportId] = useState<number | null>(null)
  const [markingPartialId, setMarkingPartialId] = useState<number | null>(null)
  const [aggregateSelection, setAggregateSelection] = useState<number[] | null>(null)
  const [aggregating, setAggregating] = useState(false)
  const [dissolvingId, setDissolvingId] = useState<number | null>(null)
  const [aggregateError, setAggregateError] = useState<string | null>(null)

  // Mit jedem Laden des Details (anderes Projekt, Neuladen) geht der Bündeln-Dialog
  // zu — die Auswahl gehört zur Liste, aus der sie stammt.
  useEffect(() => {
    if (ladeSchluessel === null) return
    setAggregateSelection(null)
    setAggregateError(null)
  }, [ladeSchluessel])

  // Rapport-PDF öffnen. Der Server rendert es frisch (zugriffsgeprüft: eigener
  // Rapport oder eigenes Projekt) — deshalb Blob statt Direkt-URL.
  async function openPdf(report: ProjectReport) {
    setOpeningReportId(report.id)
    try {
      const { blob, filename } = await downloadRapportPdf(report.id, !!report.signature_timestamp)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      // Auf dem Handy öffnet der PDF-Viewer die Datei; am Desktop landet sie im
      // Download-Ordner. Ein neues Fenster (window.open) blockiert iOS Safari,
      // weil der await den User-Gesten-Kontext verliert.
      a.download = filename
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) { onLoggedOut(); return }
      window.alert('Rapport konnte nicht geöffnet werden.')
    } finally {
      setOpeningReportId(null)
    }
  }

  // Eigenen Fehleintrag wegräumen. Der Server lässt nur eigene, unsignierte und
  // unverrechnete Rapporte zu — hier wird der Knopf entsprechend nur dort gezeigt.
  async function deleteOwn(report: ProjectReport) {
    if (!window.confirm(
      `Rapport vom ${fmtTag(report.report_date)} wirklich löschen? `
      + 'Erfasste Stunden und Material werden mitgelöscht.'
    )) return
    setDeletingReportId(report.id)
    try {
      await deleteOwnRapport(report.id)
      setReports(prev => prev.filter(r => r.id !== report.id))
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) { onLoggedOut(); return }
      window.alert(err instanceof Error && err.message
        ? err.message
        : 'Rapport konnte nicht gelöscht werden. Bitte melde dich beim Projektleiter.')
    } finally {
      setDeletingReportId(null)
    }
  }

  async function aggregate() {
    if (!selected || !aggregateSelection || aggregateSelection.length === 0) return
    setAggregating(true)
    setAggregateError(null)
    try {
      const res = await createAggregateReport(selected.id, aggregateSelection)
      // Beide Listen frisch holen statt lokal zusammenzubauen: der Behälter trägt
      // einen vom Server gebauten Beschrieb (Datum + Arbeit je Einsatz), und die
      // Kinder sind ab jetzt gesperrt. Ein selbst gestrickter Zwischenzustand wiche
      // davon ab — und die freien Teilrapporte sind es nicht mehr.
      const [fresh, freshPartials] = await Promise.all([
        fetchProjectReports(selected.id),
        fetchBundleableReports(selected.id).catch(() => [] as ProjectReport[]),
      ])
      setReports(fresh)
      setBundleable(freshPartials)
      setAggregateSelection(null)
      // Direkt in die Unterschrift — dafür wurde gebündelt. Es ist derselbe
      // Signatur-Weg wie beim gewöhnlichen Rapport (POST /pwa/chat/sign/{id}).
      setSigningReportId(res.report_id)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) { onLoggedOut(); return }
      setAggregateError(err instanceof Error && err.message
        ? err.message
        : 'Der Gesamtrapport konnte nicht erstellt werden.')
    } finally {
      setAggregating(false)
    }
  }

  /**
   * «Weiterer Einsatz» an einem bestehenden Rapport: nimmt ihn in die Teilrapport-
   * Serie auf und springt direkt in den Chat für den nächsten Tag.
   *
   * Der Weg rückwärts zur Abschluss-Wahl im Chat — dass eine Baustelle länger dauert,
   * stellt sich meist erst am zweiten Tag heraus. Beide Schritte in einem Griff, weil
   * sie zusammen gemeint sind: erst danach taucht der erste Tag in «Gesamtrapport
   * erstellen» auf, und im Chat ist «Teilrapport» dann von selbst vorausgewählt.
   *
   * Was der erste Rapport behält: Stunden, Material, Beschrieb, sein PDF (dort steht
   * weiterhin «Rapport») und eine bereits geholte Unterschrift. Was er verliert: die
   * Verrechenbarkeit, bis der Gesamtrapport unterschrieben ist — deshalb sagt die
   * Rückfrage es, statt es geschehen zu lassen.
   */
  async function addNextEinsatz(report: ProjectReport) {
    if (!selected) return
    if (!report.is_partial && !window.confirm(
      `Rapport vom ${fmtTag(report.report_date)} zur mehrtägigen Baustelle machen?\n\n`
      + 'Er wird dann zusammen mit den weiteren Einsätzen zu einem Gesamtrapport '
      + 'gebündelt, den der Kunde EINMAL unterschreibt.\n\n'
      + 'Bis dahin wird er nicht verrechnet. Stunden, Material und eine bereits '
      + 'geholte Unterschrift bleiben unverändert.'
    )) return
    setMarkingPartialId(report.id)
    setAggregateError(null)
    try {
      await markReportPartial(selected.id, report.id)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) { onLoggedOut(); return }
      setAggregateError(err instanceof Error && err.message
        ? err.message
        : 'Der Rapport konnte nicht zur Serie hinzugefügt werden.')
      return
    } finally {
      setMarkingPartialId(null)
    }
    // Erst jetzt in den Chat: die Liste hinter uns ist gleich weg, ein Reload wäre
    // verschenkt. Beim Zurückkommen lädt der Projekt-Detail sie ohnehin neu.
    onStartRapport({
      id: String(selected.id), name: selected.name,
      workTypes: selected.art_der_arbeit ?? [],
    })
  }

  async function dissolve(report: ProjectReport) {
    if (!selected) return
    if (!window.confirm(
      'Bündelung auflösen? Die Teilrapporte werden wieder frei und lassen sich neu '
      + 'zusammenstellen. Der Gesamtrapport selbst verschwindet.'
    )) return
    setDissolvingId(report.id)
    setAggregateError(null)
    try {
      await dissolveAggregateReport(selected.id, report.id)
      const [fresh, freshPartials] = await Promise.all([
        fetchProjectReports(selected.id),
        // Ohne Feature keine Liste — auflösen bleibt trotzdem erreichbar (Spec §5.5),
        // nur den Bündeln-Dialog gibt es dann nicht.
        teilrapportEnabled
          ? fetchBundleableReports(selected.id).catch(() => [] as ProjectReport[])
          : Promise.resolve([] as ProjectReport[]),
      ])
      setReports(fresh)
      setBundleable(freshPartials)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) { onLoggedOut(); return }
      setAggregateError(err instanceof Error && err.message
        ? err.message
        : 'Der Gesamtrapport konnte nicht aufgelöst werden.')
    } finally {
      setDissolvingId(null)
    }
  }

  function unterschriftFertig(reportId: number, justSigned: boolean) {
    setSigningReportId(null)
    // Die Zeile lokal auf "unterschrieben" setzen: das PDF baut
    // der Server im Hintergrund, ein Neuladen der Liste käme zu
    // früh und zeigte den Rapport weiter als unsigniert. Der
    // Zeitstempel ist damit ein paar Sekunden vor dem in der DB —
    // sichtbar ist ohnehin nur der Zustand, nicht die Uhrzeit.
    if (justSigned) {
      setReports(prev => prev.map(x => x.id === reportId
        ? { ...x, signature_timestamp: new Date().toISOString() }
        : x))
    }
  }

  return {
    deletingReportId, openingReportId, signingReportId, setSigningReportId, markingPartialId,
    aggregateSelection, setAggregateSelection, aggregating, dissolvingId, aggregateError,
    setAggregateError, openPdf, deleteOwn, aggregate, addNextEinsatz, dissolve, unterschriftFertig,
  }
}
