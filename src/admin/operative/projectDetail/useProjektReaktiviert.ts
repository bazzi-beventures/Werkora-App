import { useEffect } from 'react'
import type { Project } from '../../../api/admin/projects'
import { PROJEKT_REAKTIVIERT_EVENT } from '../../components/ProjektAbgeschlossenDialog'

/**
 * Hat die Rückfrage «Projekt ist abgeschlossen» (ProjektAbgeschlossenDialog) DIESES
 * Projekt reaktiviert, zieht das offene Projekt-Detail den Status nach — sonst
 * stünde im Kopf weiter «Abgeschlossen», obwohl es wieder offen ist.
 */
export function useProjektReaktiviert(
  projectId: string | undefined,
  onProjectUpdated: ((patch: Partial<Project>) => void) | undefined,
) {
  useEffect(() => {
    if (!projectId || !onProjectUpdated) return
    const beiReaktiviert = (e: Event) => {
      if ((e as CustomEvent<string>).detail === projectId) onProjectUpdated({ status: 'offen', is_closed: false })
    }
    window.addEventListener(PROJEKT_REAKTIVIERT_EVENT, beiReaktiviert)
    return () => window.removeEventListener(PROJEKT_REAKTIVIERT_EVENT, beiReaktiviert)
  }, [projectId, onProjectUpdated])
}
