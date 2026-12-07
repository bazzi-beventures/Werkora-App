// Hochladen und Umbenennen der Projektdateien in der Monteur-App — aus
// ProjekteScreen.tsx gezogen (tech-schulden-2026-12.md §6 Charge U Punkt 3),
// Verhalten unverändert.
import { useState } from 'react'
import { ApiError } from '../../api/client'
import { listProjectFiles, renameProjectFile, uploadProjectFile } from '../../api/projectFiles'
import { projectFileTooLarge } from '../../shared/projectFileTypes'
import type { ProjectFile, ProjectFileCategory } from '../../shared/projectDetail/types'
import { SCOPE } from './useProjektDetail'

// Kategorien, die ein Mitarbeiter im Feld vergeben darf — echte Teilmenge der
// Kategorien aus shared/projectDetail/types. Aus dem Reiter Lieferantendokumente
// ist nur "lieferschein" dabei; Angebot Lieferant, Bestellungen und
// Auftragsbestätigung bleiben dem Admin vorbehalten. `Extract` statt einer
// zweiten Aufzählung: eine hier erfundene Kategorie fällt sofort auf.
export type FileCategory = Extract<ProjectFileCategory, 'fotos' | 'masse' | 'lieferschein' | 'rapport' | 'sonstiges'>

// Einziger Teilordner der Lieferantendokumente, den der Monteur sieht: der
// Lieferschein. Angebot Lieferant / Bestellungen / Auftragsbestätigung bleiben
// der Verwaltung vorbehalten (Einkaufspreise) — der Server filtert sie schon aus
// der Liste (ADMIN_ONLY_FILE_CATEGORIES in agents/routers/_deps.py), diese Karte
// zeigt also nie mehr, als die API ohnehin liefert.
export const LIEFERSCHEIN_CATEGORY: FileCategory = 'lieferschein'

export interface ProjektDateien {
  uploading: boolean
  /** Sichtbarer Fehler je Karte (Lieferschein vs. übrige Dateien) — bis 20261024
   *  wurde ein gescheiterter Upload still geschluckt, und der Monteur hielt den
   *  Lieferschein für abgelegt (docs/specs/lieferschein-erfassung.md §2.1). */
  uploadError: { lieferschein: boolean; text: string } | null
  uploadCategory: FileCategory
  setUploadCategory: (c: FileCategory) => void
  /** Inline-Umbenennen einer Datei/eines Fotos — auch als zugewiesener Monteur, nicht nur Admin. */
  renamingFileId: string | null
  setRenamingFileId: (id: string | null) => void
  renameValue: string
  setRenameValue: (v: string) => void
  upload: (e: React.ChangeEvent<HTMLInputElement>, category: FileCategory) => Promise<void>
  rename: (fileId: string) => Promise<void>
}

export function useProjektDateien(
  projectId: string | undefined, setFiles: (f: ProjectFile[]) => void,
): ProjektDateien {
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<{ lieferschein: boolean; text: string } | null>(null)
  const [uploadCategory, setUploadCategory] = useState<FileCategory>('fotos')
  const [renamingFileId, setRenamingFileId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')

  async function upload(e: React.ChangeEvent<HTMLInputElement>, category: FileCategory) {
    if (!projectId || !e.target.files?.length) return
    const filesToUpload = Array.from(e.target.files)
    const input = e.target
    // Zu grosse Datei (meist ein zu langes Video) gar nicht erst losschicken.
    const tooLarge = filesToUpload.map(projectFileTooLarge).find(Boolean)
    if (tooLarge) {
      setUploadError({ lieferschein: category === LIEFERSCHEIN_CATEGORY, text: tooLarge })
      input.value = ''
      return
    }
    setUploading(true)
    setUploadError(null)
    try {
      // Backend nimmt eine Datei pro Request → sequentiell hochladen
      for (const file of filesToUpload) {
        await uploadProjectFile(SCOPE, projectId, file, category)
      }
      setFiles(await listProjectFiles(SCOPE, projectId))
    } catch (err) {
      setUploadError({
        lieferschein: category === LIEFERSCHEIN_CATEGORY,
        text: err instanceof ApiError && err.status === 400 && err.message
          ? err.message
          : 'Hochladen fehlgeschlagen — die Datei ist nicht abgelegt. Bitte erneut versuchen.',
      })
    } finally {
      setUploading(false)
      input.value = ''  // gleiche Datei erneut auswählbar machen
    }
  }

  async function rename(fileId: string) {
    const name = renameValue.trim()
    if (!projectId || !name) { setRenamingFileId(null); return }
    try {
      await renameProjectFile(SCOPE, projectId, fileId, name)
      setFiles(await listProjectFiles(SCOPE, projectId))
    } catch {
      // silently ignore rename errors in user view
    } finally {
      setRenamingFileId(null)
    }
  }

  return {
    uploading, uploadError, uploadCategory, setUploadCategory,
    renamingFileId, setRenamingFileId, renameValue, setRenameValue, upload, rename,
  }
}
