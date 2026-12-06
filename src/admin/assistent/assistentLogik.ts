// Reine Helfer des Büro-Assistenten (docs/specs/buero-assistent-chat.md §6).
import type { Nachricht } from '../../api/assistent'
import type { AdminScreen } from '../useAdminNav'

export interface Treffer {
  typ: 'mail' | 'projekt' | 'kunde'
  id: string
  titel: string
  zeile?: string
  datum?: string | null
}

export interface Entwurf {
  an: string | null
  an_herkunft: string | null
  betreff: string
  text: string
  quellen: { typ: Treffer['typ']; id: string; titel: string }[]
  hinweise: string[]
  erledigt: boolean
}

const TYPEN = new Set(['mail', 'projekt', 'kunde'])

/** Die Treffer einer Fundstellen-Karte — Unbekanntes fällt weg. */
export function trefferVon(n: Nachricht): Treffer[] {
  const roh = (n.daten as { treffer?: unknown }).treffer
  if (!Array.isArray(roh)) return []
  return roh.filter((t): t is Treffer =>
    !!t && typeof t === 'object' && TYPEN.has((t as Treffer).typ) && typeof (t as Treffer).id === 'string')
}

export function optionenVon(n: Nachricht): string[] {
  const roh = (n.daten as { optionen?: unknown }).optionen
  return Array.isArray(roh) ? roh.filter((o): o is string => typeof o === 'string') : []
}

export function entwurfVon(n: Nachricht): Entwurf {
  const d = n.daten as Partial<Entwurf>
  return {
    an: typeof d.an === 'string' ? d.an : null,
    an_herkunft: typeof d.an_herkunft === 'string' ? d.an_herkunft : null,
    betreff: typeof d.betreff === 'string' ? d.betreff : '',
    text: typeof d.text === 'string' ? d.text : '',
    quellen: Array.isArray(d.quellen) ? d.quellen.filter(q => q && TYPEN.has(q.typ)) : [],
    hinweise: Array.isArray(d.hinweise) ? d.hinweise.filter((h): h is string => typeof h === 'string') : [],
    erledigt: d.erledigt === true,
  }
}

/** Wohin ein Treffer führt: Projekt- und Kundenmaske direkt, eine Mail in den Eingang. */
export function zielVon(t: Pick<Treffer, 'typ' | 'id'>): { screen: AdminScreen; id?: string } {
  if (t.typ === 'projekt') return { screen: 'projects', id: t.id }
  if (t.typ === 'kunde') return { screen: 'customers', id: t.id }
  return { screen: 'eingang' }
}

export const TYP_LABEL: Record<Treffer['typ'], string> = { mail: 'Mail', projekt: 'Projekt', kunde: 'Kunde' }

/** «Do 11.12.2026» aus einem ISO-Zeitpunkt; leer, wenn unlesbar. */
export function datumKurz(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('de-CH', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })
}

/** Ein Entwurf ändert sich lokal; gespeichert wird beim Verlassen des Feldes. */
export function ersetzeNachricht(liste: Nachricht[], neu: Nachricht): Nachricht[] {
  return liste.map(n => (n.id === neu.id ? neu : n))
}

export const BEISPIELE = [
  'Ich möchte auf die letzte Mail von … antworten:',
  'Was ist bei Projekt … noch offen?',
  'Was hat Kunde … zuletzt geschrieben?',
]
