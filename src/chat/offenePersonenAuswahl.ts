import type { StaffChoiceOption } from '../api/chat'

// Wann die Personen-Auswahl (PersonenAuswahl.tsx) offen ist.
//
// Kein eigener Zustand im ChatScreen: die Auswahl ist offen, solange die LETZTE
// Nachricht im Verlauf die Rückfrage ist. Nach dem Antippen steht dort die
// Antwort des Monteurs, nach einem Fehler eine Fehlermeldung — der Server hält
// die Auswahl trotzdem und bietet sie bei der nächsten Nachricht wieder an.

interface MitAuswahl {
  role: 'user' | 'bot'
  action_taken?: string | null
  staff_choice?: StaffChoiceOption[]
}

/** Die offene Personen-Auswahl, oder `null`. */
export function offenePersonenAuswahl(messages: MitAuswahl[]): StaffChoiceOption[] | null {
  const letzte = messages[messages.length - 1]
  if (!letzte || letzte.role !== 'bot' || letzte.action_taken !== 'staff_choice') return null
  return letzte.staff_choice?.length ? letzte.staff_choice : null
}
