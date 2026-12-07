// Kommentar schreiben im Projekt-Detail der Monteur-App — aus ProjekteScreen.tsx
// gezogen (tech-schulden-2026-12.md §6 Charge U Punkt 3), Verhalten unverändert.
import { useState } from 'react'
import { apiFetch } from '../../api/client'
import { rememberProjectComments } from '../../api/offlineStore'
import type { ProjectComment } from '../../shared/projectDetail/types'

export interface KommentarEntwurf {
  newComment: string
  setNewComment: (v: string) => void
  addingComment: boolean
  add: () => Promise<void>
}

/** Der Entwurf lebt beim Screen, nicht in der Karte — wie vorher im Screen-State. */
export function useKommentarEntwurf(
  projectId: string | undefined, userId: string, setComments: (c: ProjectComment[]) => void,
): KommentarEntwurf {
  const [newComment, setNewComment] = useState('')
  const [addingComment, setAddingComment] = useState(false)

  async function add() {
    if (!projectId || !newComment.trim()) return
    setAddingComment(true)
    try {
      await apiFetch(`/pwa/projects/${projectId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ text: newComment.trim() }),
      })
      const updated = await apiFetch(`/pwa/projects/${projectId}/comments`) as ProjectComment[]
      setComments(updated)
      rememberProjectComments(userId, projectId, updated)
      setNewComment('')
    } catch {
      // silently ignore
    } finally {
      setAddingComment(false)
    }
  }

  return { newComment, setNewComment, addingComment, add }
}
