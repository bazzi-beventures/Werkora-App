// Abwesenheitsarten — eine Liste für Mitarbeiter-App und Admin (Spiegel von
// services/absenz_arten.py). Befund Abwesenheitsmanagement 2026-12-13, Pakete 2/3.

export type AbsenzArt =
  | 'vacation' | 'sick' | 'accident' | 'military' | 'maternity' | 'paternity' | 'care'
  | 'special_leave' | 'school' | 'compensation' | 'unpaid' | 'other'

interface ArtInfo {
  value: AbsenzArt
  label: string
  /** true = Antrag (wartet auf Freigabe), false = Meldung (gilt sofort). */
  freigabe: boolean
  /** Farbe im Absenzen-Kalender (Admin; Tokens aus admin/tokens.css). */
  farbe: string
}

export const ABSENZ_ARTEN: ArtInfo[] = [
  { value: 'vacation', label: 'Ferien', freigabe: true, farbe: '#3b82f6' },
  { value: 'sick', label: 'Krankheit', freigabe: false, farbe: '#ef4444' },
  { value: 'accident', label: 'Unfall', freigabe: false, farbe: 'var(--danger)' },
  { value: 'military', label: 'Militär / Zivildienst / Zivilschutz', freigabe: false, farbe: '#059669' },
  { value: 'maternity', label: 'Mutterschaft', freigabe: false, farbe: 'var(--kpi-tab-kunden)' },
  { value: 'paternity', label: 'Vaterschaft / anderer Elternteil', freigabe: true, farbe: 'var(--kpi-tab-pipeline)' },
  { value: 'care', label: 'Betreuung Angehörige', freigabe: false, farbe: 'var(--warning)' },
  { value: 'special_leave', label: 'Bezahlter Freitag (Hochzeit, Todesfall …)', freigabe: true, farbe: 'var(--kpi-tab-finanzen)' },
  { value: 'school', label: 'Berufsschule / Weiterbildung', freigabe: true, farbe: 'var(--kpi-tab-material)' },
  { value: 'compensation', label: 'Kompensation Überzeit', freigabe: true, farbe: 'var(--kpi-tab-arbeitszeit)' },
  { value: 'unpaid', label: 'Unbezahlter Urlaub', freigabe: true, farbe: 'var(--text-muted)' },
  { value: 'other', label: 'Sonstiges', freigabe: true, farbe: '#6b7280' },
]

/** Kein Freitext: Krankheit und Unfall (der Grund ist ein Gesundheitsdatum, DSG Art. 5 lit. c). */
export const OHNE_BEMERKUNG: ReadonlySet<string> = new Set(['sick', 'accident'])
/** Prozent-Arbeitsunfähigkeit erlaubt. */
export const TEILWEISE_ERLAUBT: ReadonlySet<string> = new Set(['sick', 'accident'])

const BY_VALUE: Record<string, ArtInfo> = Object.fromEntries(ABSENZ_ARTEN.map(a => [a.value, a]))

export function absenzLabel(art: string): string {
  return BY_VALUE[art]?.label ?? 'Abwesenheit'
}

export function absenzFarbe(art: string): string {
  return BY_VALUE[art]?.farbe ?? 'var(--text-muted)'
}

export function brauchtFreigabe(art: string): boolean {
  return BY_VALUE[art]?.freigabe ?? true
}
