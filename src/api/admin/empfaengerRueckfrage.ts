// Rückfrage vor dem Versand an eine Adresse, die beim Kunden nirgends hinterlegt ist
// (Server: 409 `empfaenger_unbekannt`, agents/routers/_versand_wache.py).
//
// Hier und nicht in den Dialogen: Rechnung und Offerte werden an vier Stellen versendet
// (Übersicht, Projekt, Offerten-Dialog, Betreiber-Seite), und keine soll die Frage
// vergessen können.
import { ApiError } from '../client'

const EMPFAENGER_UNBEKANNT = 'empfaenger_unbekannt'

/** `senden(false)`; fragt der Server nach, entscheidet der Nutzer über `senden(true)`. */
export async function mitEmpfaengerRueckfrage(senden: (bestaetigt: boolean) => Promise<unknown>): Promise<void> {
  try {
    await senden(false)
  } catch (e) {
    if (!(e instanceof ApiError) || e.code !== EMPFAENGER_UNBEKANNT) throw e
    if (!window.confirm(`${e.message}\n\nTrotzdem senden?`)) {
      throw new ApiError(e.status, 'Nicht gesendet. Bitte prüfe die Adresse.', e.code)
    }
    await senden(true)
  }
}
