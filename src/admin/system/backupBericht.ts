// Statuszeilen der Datensicherung (docs/specs/datensicherung-v3.md §5.1, §5.3):
// Position in der Warteschlange und der gelbe Hinweis, wenn Dateien fehlten.
// Rein, damit die Texte ohne Rendern getestet werden können.

import { BackupLauf, DocumentBackupJob } from '../../api/admin'

// Tausendertrennzeichen von Hand: toLocaleString hängt am ICU-Stand (' oder ’).
const zahl = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '’')

/** «2 Sicherungen vor dir» bzw. «Als Nächstes dran» — null, wenn unbekannt. */
export function warteschlangenText(position: number | null | undefined): string | null {
  if (position == null) return null
  if (position <= 0) return 'Als Nächstes dran — der Export beginnt innerhalb einer Minute.'
  if (position === 1) return '1 Sicherung vor dir in der Warteschlange.'
  return `${zahl(position)} Sicherungen vor dir in der Warteschlange.`
}

/** Gelber Hinweis «3 von 2'140 Dateien fehlten» — null, wenn alles drin ist. */
export function berichtHinweis(
  job: Pick<DocumentBackupJob, 'document_count' | 'missing_count' | 'skipped_count'>,
): string | null {
  const fehlt = job.missing_count ?? 0
  const uebersprungen = job.skipped_count ?? 0
  if (fehlt + uebersprungen === 0) return null
  const geplant = (job.document_count ?? 0) + fehlt + uebersprungen
  const teile: string[] = []
  if (fehlt) teile.push(`${zahl(fehlt)} von ${zahl(geplant)} Dateien fehlten`)
  if (uebersprungen) teile.push(`${zahl(uebersprungen)} wurden übersprungen`)
  return `${teile.join(', ')}. Die Sicherung ist nicht vollständig.`
}

export function formatBytes(n: number): string {
  if (!n) return '0 B'
  const mb = n / (1024 * 1024)
  if (mb >= 1) return `${mb.toFixed(1)} MB`
  return `${Math.max(1, Math.round(n / 1024))} KB`
}

const STATUS_TEXT: Record<string, string> = {
  pending: 'wartet', running: 'läuft', ready: 'bereit', failed: 'fehlgeschlagen',
  cancelled: 'abgebrochen',
}

/** Eine Zeile der Historie (§5.6, B7): Datum, Typ, Umfang, Grösse, Hinweis. */
export function historieZeile(lauf: BackupLauf, jetzt: Date = new Date()): {
  datum: string; typ: string; groesse: string; stand: string
} {
  const datum = lauf.created_at ? lauf.created_at.slice(0, 10) : ''
  const typ = lauf.scope === 'partial' && lauf.range_from && lauf.range_to
    ? `Teil ${lauf.range_from} bis ${lauf.range_to}`
    : 'Voll'
  let stand = STATUS_TEXT[lauf.status] ?? lauf.status
  if (lauf.status === 'ready') {
    const abgelaufen = lauf.expires_at != null && new Date(lauf.expires_at) <= jetzt
    stand = lauf.first_download_at ? 'abgeholt' : abgelaufen ? 'verfallen, nicht abgeholt' : 'bereit'
    const hinweis = berichtHinweis(lauf)
    if (hinweis) stand += ` · ${hinweis.split('.')[0]}`
  }
  const groesse = lauf.status === 'ready'
    ? `${zahl(lauf.document_count)} Datei(en) · ${formatBytes(lauf.total_bytes)}`
    : ''
  return { datum, typ, groesse, stand }
}

/** Was die Erinnerung «Datensicherung fällig» anbietet (§5.8, E8); 0 = aus. */
export const ERINNERUNG_RHYTHMEN: { monate: number; text: string }[] = [
  { monate: 0, text: 'Keine Erinnerung' },
  { monate: 1, text: 'Jeden Monat' },
  { monate: 3, text: 'Alle 3 Monate' },
  { monate: 6, text: 'Alle 6 Monate' },
  { monate: 12, text: 'Einmal im Jahr' },
]

/** «Letztes Vollbackup: 14.11.2026» bzw. «… noch nie» — abgeholt zählt, nicht erstellt. */
export function letztesVollbackupText(iso: string | null | undefined): string {
  if (!iso) return 'Letztes heruntergeladenes Vollbackup: noch nie'
  const [j, m, t] = iso.slice(0, 10).split('-')
  return `Letztes heruntergeladenes Vollbackup: ${t}.${m}.${j}`
}
