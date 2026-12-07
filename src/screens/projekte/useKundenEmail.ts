// Kunden-E-Mail nachtragen im Projekt-Detail der Monteur-App (Spec
// docs/specs/kunden-email-erfassen.md) — aus ProjekteScreen.tsx gezogen
// (tech-schulden-2026-12.md §6 Charge U Punkt 3), Verhalten unverändert.
import { useEffect, useState } from 'react'
import { ApiError, isNetworkError } from '../../api/client'
import { rememberProjects } from '../../api/offlineStore'
import { looksLikeEmail, setCustomerEmail } from '../../api/customerEmail'
import type { MonteurProject } from '../../shared/projectDetail/types'

export const OFFLINE_EMAIL_HINT = 'Die Kunden-E-Mail lässt sich nur online erfassen.'

export interface KundenEmail {
  emailDraft: string
  setEmailDraft: (v: string) => void
  emailEditing: boolean
  setEmailEditing: (v: boolean) => void
  savingEmail: boolean
  emailError: string | null
  setEmailError: (v: string | null) => void
  save: () => Promise<void>
}

interface Optionen {
  selected: MonteurProject | null
  userId: string
  setProjects: React.Dispatch<React.SetStateAction<MonteurProject[]>>
  setSelected: React.Dispatch<React.SetStateAction<MonteurProject | null>>
  onLoggedOut: () => void
  /** Wechselt mit jedem Laden des Details (useProjektDetail). */
  ladeSchluessel: string | null
}

// Das Feld steht bei den Projektinfos, nicht im Rapport-Chat: gefragt wird nicht, es
// ist eine Angabe, die man ergänzt, wenn man sie ohnehin gerade hat. `editing` ist
// getrennt vom Leer-Fall, weil eine gepflegte Adresse zuerst als Wert dasteht und erst
// auf «Ändern» zum Eingabefeld wird — sonst überschriebe ein Fehlgriff die Adresse,
// die schon stimmte.
export function useKundenEmail({
  selected, userId, setProjects, setSelected, onLoggedOut, ladeSchluessel,
}: Optionen): KundenEmail {
  const [emailDraft, setEmailDraft] = useState('')
  const [emailEditing, setEmailEditing] = useState(false)
  const [savingEmail, setSavingEmail] = useState(false)
  const [emailError, setEmailError] = useState<string | null>(null)

  // Ein halb getippter Entwurf gehört zu dem Projekt, in dem er entstanden ist —
  // sonst schlüge er beim nächsten geöffneten Projekt einem fremden Kunden vor.
  useEffect(() => {
    if (ladeSchluessel === null) return
    setEmailDraft('')
    setEmailEditing(false)
    setEmailError(null)
  }, [ladeSchluessel])

  async function save() {
    const customer = selected?.customer
    if (!selected || !customer) return
    const value = emailDraft.trim()
    if (!looksLikeEmail(value)) {
      setEmailError('Das sieht nicht nach einer E-Mail-Adresse aus.')
      return
    }
    setSavingEmail(true)
    setEmailError(null)
    try {
      const saved = await setCustomerEmail(selected.id, value)
      // Lokal nachziehen statt neu laden: derselbe Kunde hängt an mehreren
      // Projekten des Monteurs, und der Offline-Snapshot trägt dieselben Zeilen —
      // ohne das Nachziehen stünde die Adresse beim nächsten Öffnen wieder leer da.
      const withEmail = (p: MonteurProject): MonteurProject => (
        p.customer && p.customer.id === customer.id
          ? { ...p, customer: { ...p.customer, email: saved } }
          : p
      )
      setProjects(prev => {
        const next = prev.map(withEmail)
        rememberProjects(userId, next)
        return next
      })
      setSelected(prev => (prev ? withEmail(prev) : prev))
      setEmailEditing(false)
      setEmailDraft('')
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) { onLoggedOut(); return }
      setEmailError(isNetworkError(err)
        ? OFFLINE_EMAIL_HINT
        : 'Die Adresse konnte nicht gespeichert werden.')
    } finally {
      setSavingEmail(false)
    }
  }

  return {
    emailDraft, setEmailDraft, emailEditing, setEmailEditing, savingEmail, emailError, setEmailError, save,
  }
}
