// Wann eine Rechnung ihren Text noch ändern kann (WW-130) — dieselben Guards wie
// der Server (services/invoice_send_flow.py::texte_aendern): offen/ausstehend, nie
// versendet (bexio bekommt sie erst dann), keine Anzahlung.

export function texteAenderbar(inv: { status: string; sent_at?: string | null; invoice_kind?: string | null }): boolean {
  return (inv.status === 'ausstehend' || inv.status === 'offen') && !inv.sent_at && inv.invoice_kind !== 'anzahlung'
}
