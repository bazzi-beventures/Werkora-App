// Aufgaben abhaken im Projekt-Detail der Monteur-App, samt Offline-Queue — aus
// ProjekteScreen.tsx gezogen (tech-schulden-2026-12.md §6 Charge U Punkt 3),
// Verhalten unverändert.
//
// Offline-Queue für abgehakte Aufgaben (Monteur ohne Netz auf der Baustelle):
// Persistenz, Versuchs-Deckel und Reconcile stehen in taskQueue.ts — hier bleibt nur
// der Drain-Loop, der die Server-Calls macht.
import { useCallback, useEffect, useRef } from 'react'
import { isNetworkError } from '../../api/client'
import { type ProjectTask, toggleProjectTaskDone } from '../../api/projectTasks'
import { rememberProjectTasks } from '../../api/offlineStore'
import { sitzungPasstZu } from '../../api/sitzungsKonto'
import { SK } from '../../api/storageKeys'
import {
  type QueuedTaskToggle, enqueueTaskToggle, loadTaskQueue, reconcileTaskQueue, saveTaskQueue, taskKey,
} from './taskQueue'

export function useAufgaben(
  projectId: string | undefined, userId: string,
  tasks: ProjectTask[], setTasks: React.Dispatch<React.SetStateAction<ProjectTask[]>>,
): (task: ProjectTask) => Promise<void> {
  // Re-Entrancy-Schutz: flatterndes Netz darf keine zwei Drains parallel
  // starten. Der Server-Call ist zwar idempotent (Doppel-Toggle schadet nicht),
  // aber der Guard spart überflüssige Requests und hält die Reconcile-Logik sauber.
  const drainingRef = useRef(false)

  // Offline gepufferte Abhak-Aktionen synchronisieren, sobald wieder online.
  const drainTaskQueue = useCallback(async () => {
    if (drainingRef.current) return
    if (!navigator.onLine) return
    const q = loadTaskQueue(userId)
    if (q.length === 0) return
    drainingRef.current = true
    const remaining: QueuedTaskToggle[] = []
    const sent = new Set<string>()
    try {
      for (const item of q) {
        if (!sitzungPasstZu(userId)) break // inzwischen ist jemand anderes angemeldet
        try {
          // queued_at = realer Abhak-Zeitpunkt von der Baustelle, nicht die Sync-Zeit.
          await toggleProjectTaskDone(item.project_id, item.task_id, item.is_done, item.queued_at)
          sent.add(taskKey(item))
        } catch {
          remaining.push({ ...item, attempts: (item.attempts ?? 0) + 1 })
        }
      }
    } finally {
      // Reconcile gegen den aktuellen Stand statt blind zu überschreiben — und
      // MIT Versuchs-Deckel: Einträge, die MAX_DRAIN_ATTEMPTS erreicht haben
      // (gelöschte Aufgabe → 404, CORS-Dauerfehler), fliegen raus statt bei
      // jedem online-Event erneut versucht zu werden. Details in taskQueue.ts.
      saveTaskQueue(userId, reconcileTaskQueue(loadTaskQueue(userId), sent, remaining))
      drainingRef.current = false
    }
  }, [userId])

  useEffect(() => {
    if (navigator.onLine) { void drainTaskQueue() }
    const onOnline = () => { void drainTaskQueue() }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [drainTaskQueue])

  // Hakt eine Aufgabe ab: erst optimistisch lokal, dann Server bzw. Offline-Queue.
  // checkedAt ist der echte Abhak-Moment — er wird mitgeschickt (auch offline via
  // Queue), damit done_at den Zeitpunkt vom Feld zeigt und nicht die Sync-Zeit.
  return async function toggleTask(task: ProjectTask) {
    if (!projectId) return
    const next = !task.is_done
    const checkedAt = next ? new Date().toISOString() : null
    const myName = localStorage.getItem(SK.DISPLAY_NAME)
    const updated = tasks.map(t => t.id === task.id
      ? { ...t, is_done: next, done_at: checkedAt, done_by_name: next ? (myName ?? t.done_by_name) : null }
      : t)
    setTasks(updated)
    // Der optimistische Toggle schreibt mit — sonst zeigt die Offline-Liste
    // nach dem Abhaken wieder den alten Stand (Spec §3.3).
    rememberProjectTasks(userId, projectId, updated)
    try {
      await toggleProjectTaskDone(projectId, task.id, next, checkedAt)
    } catch (err) {
      // isNetworkError statt isOfflineError: Funkloch (onLine === true) muss den
      // Abhak-Vorgang queuen, sonst gilt er nur optimistisch und geht bei
      // Reload verloren. Server-Toggle ist idempotent — Doppel-Sync unschädlich.
      if (isNetworkError(err)) {
        enqueueTaskToggle(userId, { project_id: projectId, task_id: task.id, is_done: next, queued_at: checkedAt ?? new Date().toISOString() })
      } else {
        // Echter Fehler → NUR diesen Haken zurückrollen (nicht die ganze Liste:
        // ein parallel abgehakter zweiter Haken behält seinen Zustand), im
        // Snapshot ebenso — sonst überlebt der abgelehnte Haken den Reload.
        setTasks(prev => prev.map(t => t.id === task.id ? task : t))
        rememberProjectTasks(userId, projectId, updated.map(t => t.id === task.id ? task : t))
      }
    }
  }
}
