// Reine Helfer der Datenpflege im Assistenten (docs/specs/assistent-datenpflege.md §7).
import type { Art, DatenleicheFall, DatenleichenGruppe, DublettenGruppe } from '../../api/datenpflege'
import type { Nachricht } from '../../api/assistent'
import type { AdminScreen } from '../useAdminNav'

const ZAEHLER_LABEL: Record<string, [string, string]> = {
  projekte: ['Projekt', 'Projekte'],
  offerten: ['Offerte', 'Offerten'],
  rechnungen: ['Rechnung', 'Rechnungen'],
  notizen: ['Notiz', 'Notizen'],
  mails: ['Mail', 'Mails'],
  dateien: ['Datei', 'Dateien'],
  kommentare: ['Kommentar', 'Kommentare'],
  termine: ['Termin', 'Termine'],
  rapporte: ['Rapport', 'Rapporte'],
}

/** «3 Projekte · 1 Offerte» — Nullen fallen weg; nichts → «nichts verknüpft». */
export function zaehlerText(zaehler: Record<string, number> | undefined): string {
  const teile = Object.entries(zaehler ?? {})
    .filter(([k, n]) => n > 0 && ZAEHLER_LABEL[k])
    .map(([k, n]) => `${n} ${ZAEHLER_LABEL[k][n === 1 ? 0 : 1]}`)
  return teile.length ? teile.join(' · ') : 'nichts verknüpft'
}

/** Satz im Dialog: was mit dem zweiten Datensatz umzieht. */
export function ziehtUmText(art: Art, zaehler: Record<string, number>, ziel: string): string {
  const was = zaehlerText(zaehler)
  if (was === 'nichts verknüpft') return `Am zweiten ${art === 'projekt' ? 'Projekt' : 'Kunden'} hängt nichts.`
  return art === 'projekt' ? `${was} ziehen ins Hauptprojekt «${ziel}».` : `${was} kommen zu «${ziel}».`
}

/** Wert eines Feldes für die Anzeige im Dialog. */
export function wertText(wert: unknown): string {
  if (wert === null || wert === undefined || wert === '') return '—'
  if (typeof wert === 'string') return wert
  if (typeof wert === 'number' || typeof wert === 'boolean') return String(wert)
  if (Array.isArray(wert)) {
    return wert.map(w => (w && typeof w === 'object'
      ? Object.values(w as Record<string, unknown>).filter(v => typeof v === 'string' && v).join(' ')
      : String(w))).join(', ') || '—'
  }
  if (typeof wert === 'object') {
    return Object.values(wert as Record<string, unknown>).filter(v => typeof v === 'string' && v).join(', ') || '—'
  }
  return String(wert)
}

export function dublettenVon(n: Nachricht): { art: Art; gruppen: DublettenGruppe[]; total: number } {
  const d = n.daten as { art?: unknown; gruppen?: unknown; gruppen_total?: unknown }
  const art: Art = d.art === 'projekt' ? 'projekt' : 'kunde'
  const gruppen = Array.isArray(d.gruppen)
    ? (d.gruppen as DublettenGruppe[]).filter(g => g && Array.isArray(g.eintraege) && g.eintraege.length >= 2)
    : []
  return { art, gruppen, total: typeof d.gruppen_total === 'number' ? d.gruppen_total : gruppen.length }
}

export function datenleichenVon(n: Nachricht): { gruppen: DatenleichenGruppe[]; aktionLabel: Record<string, string>; total: number } {
  const d = n.daten as { gruppen?: unknown; aktion_label?: unknown; total?: unknown }
  const gruppen = Array.isArray(d.gruppen)
    ? (d.gruppen as DatenleichenGruppe[]).filter(g => g && Array.isArray(g.faelle))
    : []
  const aktionLabel = d.aktion_label && typeof d.aktion_label === 'object' ? d.aktion_label as Record<string, string> : {}
  return { gruppen, aktionLabel, total: typeof d.total === 'number' ? d.total : 0 }
}

/** Wohin ein Fall führt. */
export function fallZiel(f: Pick<DatenleicheFall, 'typ' | 'id' | 'vorschlag'>): { screen: AdminScreen; id?: string } {
  if (f.typ === 'projekt') return { screen: 'projects', id: f.id }
  if (f.typ === 'kunde') return { screen: 'customers', id: f.id }
  if (f.typ === 'offerte') return { screen: 'quotes' }
  return { screen: 'project-drafts' }
}

/** Schlüssel eines Falls in der Auswahl. */
export const fallKey = (f: Pick<DatenleicheFall, 'code' | 'id'>) => `${f.code}:${f.id}`

export const MAX_FAELLE = 20

/** Auswahl → Anfrage; mehr als 20 lehnt der Server ab, die Oberfläche sperrt vorher. */
export function auswahlFaelle(gruppen: DatenleichenGruppe[], gewaehlt: Set<string>, aktion: Record<string, string>) {
  const out: { code: string; id: string; aktion: string }[] = []
  for (const g of gruppen) {
    for (const f of g.faelle) {
      if (!gewaehlt.has(fallKey(f)) || f.aktionen.length === 0) continue
      out.push({ code: f.code, id: f.id, aktion: aktion[f.code] ?? f.aktionen[0] })
    }
  }
  return out
}

export const PFLEGE_BEISPIELE = ['Gibt es doppelte Kunden?', 'Gibt es doppelt angelegte Projekte?', 'Was ist veraltet?']
