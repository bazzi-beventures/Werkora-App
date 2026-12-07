import { ProjectReport } from '../api/chat'

// Zustands-Etikett einer Rapportzeile. Rein, damit die Zustandslogik testbar ist —
// und weil sie in beiden Listen (PWA und Admin) dieselbe sein muss.
//
// Reihenfolge = Endgültigkeit: was verrechnet ist, ist verrechnet, egal wie es
// gebündelt war. Dann der Behälter, dann das gebündelte Kind, dann das freie —
// beim freien Teilrapport ist «offen» die Aussage, auf die es ankommt
// (docs/specs/teilrapport.md §3.5: der teure Fehler ist der vergessene Einsatz).
export function reportStatusLabel(
  r: Pick<ProjectReport, 'invoice_id' | 'signature_timestamp' | 'is_partial' | 'is_aggregate'
    | 'merged_into_report_id' | 'dissolved_at' | 'pl_accepted_at'>,
  invoiceLocked: boolean,
): { text: string; tone: 'neutral' | 'warn' } {
  if (r.invoice_id) {
    return { text: invoiceLocked ? 'abgerechnet' : 'auf offener Rechnung', tone: 'neutral' }
  }
  if (r.is_aggregate) {
    if (r.dissolved_at) return { text: 'Gesamtrapport – aufgelöst', tone: 'warn' }
    if (r.signature_timestamp) return { text: 'Gesamtrapport – unterschrieben', tone: 'neutral' }
    // Vom Büro ohne Kundenunterschrift abgeschlossen: zählt als Abnahme, ist aber
    // keine Unterschrift — der Monteur soll den Unterschied sehen.
    if (r.pl_accepted_at) return { text: 'Gesamtrapport – vom Büro abgeschlossen', tone: 'neutral' }
    return { text: 'Gesamtrapport – ohne Unterschrift', tone: 'warn' }
  }
  if (r.is_partial) {
    return r.merged_into_report_id
      ? { text: 'Teilrapport – im Gesamtrapport', tone: 'neutral' }
      : { text: 'Teilrapport – offen', tone: 'warn' }
  }
  if (!r.signature_timestamp && r.pl_accepted_at) return { text: 'vom Büro abgeschlossen', tone: 'neutral' }
  return {
    text: r.signature_timestamp ? 'unterschrieben' : 'ohne Unterschrift',
    tone: 'neutral',
  }
}
