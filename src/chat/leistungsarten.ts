// Kanonische Leistungsarten — Werte = CHECK-Constraint von reports.art_der_arbeit
// (Migration 20260809) und Spiegel von db.projects.WORK_TYPES; Labels wie auf dem
// gedruckten Rapportblatt und im Admin-Formular (ReportCreateForm.WORK_TYPES).
export const WORK_TYPES: { value: string; label: string }[] = [
  { value: 'Neumontage', label: 'Neumontage' },
  { value: 'Wiedermontage', label: 'Wiedermontage' },
  { value: 'Umbau', label: 'Umbau/Ersatz' },
  { value: 'Reparatur', label: 'Reparatur' },
  { value: 'Wartung', label: 'Service/Wartung' },
  { value: 'Demontage', label: 'Demontage' },
]
