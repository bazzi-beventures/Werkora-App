// Offline erfasste Rapporte eines Projekts, die auf Netz warten
// (docs/specs/offline-modus.md §4.5.5) — aus ProjekteScreen.tsx gezogen
// (tech-schulden-2026-12.md §6 Charge U Punkt 3), Verhalten unverändert.
//
// Sie sind der einzige Ort, an dem der Monteur sieht, dass noch etwas aussteht —
// ein wartender Rapport darf nie stumm auf dem Gerät liegen.
import { useEffect, useState } from 'react'
import { pendingForProject, removeRapport, retryRapport, type PendingRapport } from '../../api/rapportQueue'

export interface WartendeRapporte {
  wartendeRapporte: PendingRapport[]
  /** Welcher Eintrag gerade von Hand hochgeladen wird — für den Knopf-Zustand. */
  sendeRapportId: string | null
  /** Rückmeldung auf «Jetzt senden». Kurz und an Ort und Stelle: ein Toast wäre
   *  weg, bevor der Monteur hinschaut. */
  rapportMeldung: string | null
  sendeJetzt: (r: PendingRapport) => Promise<void>
  verwerfen: (r: PendingRapport) => Promise<void>
}

export function useWartendeRapporte(
  projectId: string | undefined, userId: string, detailReloadNonce: number, online: boolean,
  neuLaden: () => void,
): WartendeRapporte {
  const [wartendeRapporte, setWartendeRapporte] = useState<PendingRapport[]>([])
  const [sendeRapportId, setSendeRapportId] = useState<string | null>(null)
  const [rapportMeldung, setRapportMeldung] = useState<string | null>(null)

  // Läuft beim Öffnen des Detail-Screens, nach dem Erfassen und bei jedem
  // Netz-Wechsel — nach einem gelungenen Drain ist die Liste leer, und das soll man
  // sehen.
  useEffect(() => {
    if (!projectId || !userId) { setWartendeRapporte([]); return }
    let cancelled = false
    void pendingForProject(userId, String(projectId)).then(rows => {
      if (!cancelled) setWartendeRapporte(rows)
    })
    return () => { cancelled = true }
  }, [projectId, userId, detailReloadNonce, online])

  /** «Jetzt senden» — der Monteur erzwingt den Upload, statt auf einen der drei
   *  Netz-Momente zu warten (Spec §4.5.5). */
  async function sendeJetzt(r: PendingRapport) {
    setSendeRapportId(r.clientId)
    setRapportMeldung(null)
    try {
      const res = await retryRapport(r.clientId)
      if (res.ok) {
        setRapportMeldung(res.signatureLost
          // Der Rapport ist da, die Abnahme nicht — das muss der Monteur wissen,
          // solange er noch beim Kunden ist.
          ? 'Rapport übertragen — die Unterschrift wurde nicht angenommen, bitte im Projekt nachtragen.'
          : 'Rapport übertragen.')
      } else {
        setRapportMeldung(res.error ?? 'Es hat nicht geklappt.')
      }
    } finally {
      setSendeRapportId(null)
      neuLaden()
    }
  }

  /** Verwerfen. Mit Rückfrage, und mit einer deutlicheren, wenn eine
   *  Kundenunterschrift daran hängt — die ist nicht wiederbeschaffbar. */
  async function verwerfen(r: PendingRapport) {
    const frage = r.signature
      ? `Rapport vom ${r.date} endgültig verwerfen?\n\n`
        + 'Der Kunde hat ihn bereits unterschrieben. Stunden, Material UND die '
        + 'Unterschrift sind danach weg und lassen sich nicht wiederherstellen.'
      : `Rapport vom ${r.date} endgültig verwerfen?\n\n`
        + 'Die erfassten Stunden und das Material sind danach weg.'
    if (!window.confirm(frage)) return
    await removeRapport(r.clientId)
    setRapportMeldung(null)
    neuLaden()
  }

  return { wartendeRapporte, sendeRapportId, rapportMeldung, sendeJetzt, verwerfen }
}
