// Abholen eines fertigen Backups (docs/specs/datensicherung-v3.md §5.6): Download-Links
// gelten höchstens eine Stunde, das ZIP 72 Stunden. Solange der Screen offen und das
// Backup bereit ist, holt er alle 30 Minuten frische Links. Der erste Klick auf einen
// Download-Knopf meldet den Lauf als abgeholt — erst dann zählt er fürs Kontingent,
// auch wenn er später verfällt.

import { useEffect } from 'react'
import { DocumentBackupJob, getDocumentBackup, markDocumentBackupDownloaded } from '../../api/admin'

const FRISCH_MS = 30 * 60 * 1000
const gemeldet = new Set<number>()

/** Meldet den Lauf einmal je Sitzung als abgeholt; ein Fehler stört den Download nie. */
export function alsAbgeholt(job: Pick<DocumentBackupJob, 'id' | 'first_download_at'>): void {
  if (job.first_download_at || gemeldet.has(job.id)) return
  gemeldet.add(job.id)
  markDocumentBackupDownloaded(job.id).catch(() => gemeldet.delete(job.id))
}

export function useFrischeLinks(
  job: DocumentBackupJob | null, setJob: (j: DocumentBackupJob) => void,
): void {
  const id = job?.status === 'ready' && !job.expired ? job.id : null
  useEffect(() => {
    if (id == null) return
    const iv = setInterval(() => {
      getDocumentBackup(id).then(setJob).catch(() => { /* nächster Takt */ })
    }, FRISCH_MS)
    return () => clearInterval(iv)
  }, [id, setJob])
}
