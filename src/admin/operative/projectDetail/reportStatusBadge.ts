import type { ProjectReport } from './types'

// Status-Badge einer Rapportzeile. Rein und exportiert, damit die Zustandslogik
// ohne Rendern prüfbar ist.
//
// Reihenfolge = Endgültigkeit: was abgerechnet ist, ist abgerechnet — egal wie es
// gebündelt war. Danach der Behälter (er trägt die Unterschrift), dann das
// gebündelte Kind, dann der freie Teilrapport. Der bekommt bewusst ein
// WARN-Badge: der teure Fehler ist nicht der falsche Betrag, sondern der
// vergessene Einsatz (docs/specs/teilrapport.md §3.5).
export function reportStatusBadge(r: ProjectReport): { label: string; cls: string; title?: string } {
  if (r.invoice_id) return { label: 'Abgerechnet', cls: 'admin-badge-closed' }
  if (r.is_aggregate) {
    if (r.dissolved_at) {
      return {
        label: 'Gesamtrapport – aufgelöst', cls: 'admin-badge-warning',
        title: 'Die Bündelung wurde aufgelöst. Das unterschriebene PDF bleibt als Beleg '
             + 'bestehen, zählt aber nicht mehr als Abnahme — die Teilrapporte sind wieder frei.',
      }
    }
    if (r.signature_timestamp) {
      return { label: 'Gesamtrapport', cls: 'admin-badge-paid',
               title: 'Vom Kunden unterschrieben — er deckt alle gebündelten Einsätze ab.' }
    }
    if (r.pl_accepted_at) {
      return { label: 'Gesamtrapport – ohne Unterschrift abgeschlossen', cls: 'admin-badge-sent',
               title: 'Vom Projektleiter abgeschlossen, weil keine Kundenunterschrift mehr zu '
                    + 'holen war. Zählt als Abnahme — die Einsätze sind verrechenbar.' }
    }
    return { label: 'Gesamtrapport – ohne Unterschrift', cls: 'admin-badge-warning',
             title: 'Noch nicht abgenommen. Bis dahin sind weder er noch seine '
                  + 'Teilrapporte verrechenbar.' }
  }
  if (r.is_partial) {
    return r.merged_into_report_id
      ? { label: 'Teilrapport – gebündelt', cls: 'admin-badge-sent',
          title: 'Gehört zu einem Gesamtrapport und ist gesperrt (kein Bearbeiten, kein Löschen).' }
      : { label: 'Teilrapport – offen', cls: 'admin-badge-warning',
          title: 'Noch keinem Gesamtrapport zugeordnet — dieser Einsatz wird NICHT verrechnet.' }
  }
  if (r.signature_timestamp) return { label: 'Unterschrieben', cls: 'admin-badge-paid' }
  if (r.pl_accepted_at) {
    return { label: 'Ohne Unterschrift abgeschlossen', cls: 'admin-badge-sent',
             title: 'Vom Projektleiter abgeschlossen — zählt als Abnahme, ist verrechenbar.' }
  }
  if (r.source === 'admin_manual') return { label: 'Manuell', cls: 'admin-badge-sent' }
  return { label: 'Pendent', cls: 'admin-badge-open' }
}
