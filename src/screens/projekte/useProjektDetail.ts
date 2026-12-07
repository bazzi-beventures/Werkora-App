// Detail eines Projekts in der Monteur-App: Dateien, Kommentare, Aufgaben, Rapporte
// und die bündelbaren Einsätze — aus ProjekteScreen.tsx gezogen
// (tech-schulden-2026-12.md §6 Charge U Punkt 3), Verhalten unverändert.
//
// Kommentare und Aufgaben liegen im Offline-Lesepaket: kommt einer der beiden nicht
// durch, rendert das Detail aus dem Paket, mit Stand-Badge (offline-modus.md §3.3).
import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../../api/client'
import { listProjectFiles } from '../../api/projectFiles'
import { fetchBundleableReports, fetchProjectReports, type ProjectReport } from '../../api/chat'
import type { ProjectTask } from '../../api/projectTasks'
import {
  loadOfflinePackage, rememberProjectComments, rememberProjectTasks,
} from '../../api/offlineStore'
import type { ProjectComment, ProjectFile } from '../../shared/projectDetail/types'

export const SCOPE = '/pwa' as const

type Setter<T> = React.Dispatch<React.SetStateAction<T>>

export interface ProjektDetail {
  files: ProjectFile[]
  setFiles: Setter<ProjectFile[]>
  comments: ProjectComment[]
  setComments: Setter<ProjectComment[]>
  tasks: ProjectTask[]
  setTasks: Setter<ProjectTask[]>
  /** Rapporte des Projekts — nachlesen, was erfasst wurde (auch von Kollegen). */
  reports: ProjectReport[]
  setReports: Setter<ProjectReport[]>
  /** Bündelbare Einsätze (Server: ohne Rechnung, ohne Bündelung, ohne Unterschrift) —
   *  freie Teilrapporte UND gewöhnliche Rapporte. Aus der eigenen Route, nicht aus
   *  `reports`: der Server filtert dort zusätzlich verrechnete heraus und prüft das
   *  Feature. */
  bundleable: ProjectReport[]
  setBundleable: Setter<ProjectReport[]>
  loadingDetail: boolean
  /** Gesetzt, sobald das Detail aus dem Lesepaket kommt statt vom Server. */
  detailSnapshotAt: string | null
  /** Zählt bei jedem Neuladen hoch — auch die wartenden Offline-Rapporte hängen daran. */
  detailReloadNonce: number
  neuLaden: () => void
  /** Wechselt mit jedem Laden des Details (anderes Projekt, Neuladen) — `null` ohne
   *  geöffnetes Projekt. Woran Entwürfe hängen, die beim Laden verworfen werden. */
  ladeSchluessel: string | null
}

export function useProjektDetail(
  selectedId: string | undefined, userId: string, teilrapportEnabled: boolean,
): ProjektDetail {
  const [files, setFiles] = useState<ProjectFile[]>([])
  const [comments, setComments] = useState<ProjectComment[]>([])
  const [tasks, setTasks] = useState<ProjectTask[]>([])
  const [reports, setReports] = useState<ProjectReport[]>([])
  const [bundleable, setBundleable] = useState<ProjectReport[]>([])
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [detailSnapshotAt, setDetailSnapshotAt] = useState<string | null>(null)
  const [detailReloadNonce, setDetailReloadNonce] = useState(0)

  useEffect(() => {
    if (!selectedId) return
    setFiles([])
    setComments([])
    setTasks([])
    setReports([])
    setBundleable([])
    setDetailSnapshotAt(null)
    setLoadingDetail(true)
    const projectId = selectedId
    Promise.all([
      listProjectFiles(SCOPE, projectId).catch(() => [] as ProjectFile[]),
      // Kommentare und Aufgaben sind die beiden Teile, die im Lesepaket liegen —
      // deshalb `null` statt `[]` im Fehlerfall: eine leere Liste ist eine
      // Aussage («keine Kommentare»), ein fehlgeschlagener Load ist keine.
      apiFetch(`/pwa/projects/${projectId}/comments`).catch(() => null) as Promise<ProjectComment[] | null>,
      apiFetch(`/pwa/projects/${projectId}/tasks`).catch(() => null) as Promise<ProjectTask[] | null>,
      fetchProjectReports(projectId).catch(() => [] as ProjectReport[]),
      // Ohne Feature gar kein Request — die Route antwortet dann mit 403, und ein
      // erwarteter Fehler im Netzwerk-Log ist Lärm.
      teilrapportEnabled
        ? fetchBundleableReports(projectId).catch(() => [] as ProjectReport[])
        : Promise.resolve([] as ProjectReport[]),
    ]).then(([f, c, t, r, p]) => {
      setFiles(f)
      setReports(r)
      setBundleable(p)
      if (c && t) {
        setComments(c)
        setTasks(t)
        rememberProjectComments(userId, projectId, c)
        rememberProjectTasks(userId, projectId, t)
        return
      }
      // Mindestens ein Teil kam nicht durch → aus dem Lesepaket rendern, mit
      // Stand-Badge. Was durchkam, gewinnt trotzdem: es ist frischer.
      const pkg = loadOfflinePackage(userId)
      setComments(c ?? pkg?.commentsByProject[projectId] ?? [])
      setTasks(t ?? pkg?.tasksByProject[projectId] ?? [])
      if (pkg?.savedAt) setDetailSnapshotAt(pkg.savedAt)
    }).finally(() => setLoadingDetail(false))
  }, [selectedId, userId, detailReloadNonce, teilrapportEnabled])

  const neuLaden = useCallback(() => setDetailReloadNonce(n => n + 1), [])
  const ladeSchluessel = selectedId
    ? `${selectedId}|${userId}|${detailReloadNonce}|${teilrapportEnabled}`
    : null
  return {
    files, setFiles, comments, setComments, tasks, setTasks, reports, setReports,
    bundleable, setBundleable, loadingDetail, detailSnapshotAt, detailReloadNonce, neuLaden,
    ladeSchluessel,
  }
}
