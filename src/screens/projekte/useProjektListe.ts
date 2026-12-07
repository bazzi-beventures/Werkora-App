// Projektliste der Monteur-App samt Offline-Lesepaket (docs/specs/offline-modus.md
// §3.3) — aus ProjekteScreen.tsx gezogen (tech-schulden-2026-12.md §6 Charge U
// Punkt 3), Verhalten unverändert.
import { useCallback, useEffect, useState } from 'react'
import { apiFetch, ApiError, isNetworkError } from '../../api/client'
import { loadOfflinePackage, rememberProjects } from '../../api/offlineStore'
import type { MonteurProject } from '../../shared/projectDetail/types'

export interface ProjektListe {
  projects: MonteurProject[]
  setProjects: React.Dispatch<React.SetStateAction<MonteurProject[]>>
  loading: boolean
  /** Gesetzt, sobald die Liste aus dem Lesepaket kommt statt vom Server — trägt den
   *  Stand-Badge (ISO-Zeitpunkt des Snapshots). */
  listSnapshotAt: string | null
  listError: string | null
  neuLaden: () => void
}

export function useProjektListe(userId: string, onLoggedOut: () => void): ProjektListe {
  const [projects, setProjects] = useState<MonteurProject[]>([])
  const [loading, setLoading] = useState(true)
  const [listSnapshotAt, setListSnapshotAt] = useState<string | null>(null)
  // Netzwerkfehler ist ein FEHLERzustand mit Retry, kein leerer Normalzustand.
  // Bis hierher schluckte der `catch` alles ausser 401 und die Liste rendert
  // «Du bist keinem Projekt zugewiesen» — die einzige Aussage, die sicher falsch war.
  const [listError, setListError] = useState<string | null>(null)
  const [reloadNonce, setReloadNonce] = useState(0)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setListError(null)
      try {
        const data = await apiFetch('/pwa/projects') as MonteurProject[]
        if (cancelled) return
        setProjects(data)
        setListSnapshotAt(null)
        // Write-through: jeder gelungene Online-Load füllt den Snapshot nach
        // (Spec §3.3). Kostet nichts und hält ihn auch zwischen zwei Prefetches aktuell.
        rememberProjects(userId, data)
      } catch (err) {
        if (cancelled) return
        if (err instanceof ApiError && err.status === 401) { onLoggedOut(); return }
        // isNetworkError statt isOfflineError: auch «Empfangsbalken, aber kein
        // Durchkommen» soll den Snapshot zeigen. Gefahrlos, weil rein lesend —
        // die Endlos-Queue-Falle (siehe api/client.ts) betrifft nur Schreib-Queues.
        const pkg = isNetworkError(err) ? loadOfflinePackage(userId) : null
        if (pkg && pkg.projects.length > 0) {
          setProjects(pkg.projects)
          setListSnapshotAt(pkg.savedAt)
        } else {
          setProjects([])
          setListSnapshotAt(null)
          setListError(isNetworkError(err)
            ? 'Offline — deine Projekte konnten noch nicht geladen werden.'
            : 'Die Projekte konnten nicht geladen werden.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [reloadNonce, userId, onLoggedOut])

  const neuLaden = useCallback(() => setReloadNonce(n => n + 1), [])
  return { projects, setProjects, loading, listSnapshotAt, listError, neuLaden }
}
