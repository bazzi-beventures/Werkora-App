// Titel einer Zeilengruppe im Offert-Formular (Beta `griesser_pruefmaske`): steht über der
// ersten Zeile einer Gruppe, so wie Offerte und Rechnung ihn drucken. Ohne `gruppe`
// (Bestand, Stobag, freie Positionen) zeichnet er nichts.
export function ZeilenGruppenTitel({ rows, i }: { rows: { gruppe?: string }[]; i: number }) {
  const g = rows[i]?.gruppe
  if (!g || rows[i - 1]?.gruppe === g) return null
  return (
    <div style={{ fontWeight: 700, fontSize: 13, margin: '10px 0 4px' }} title="Titel auf Offerte und Rechnung">
      {g}
    </div>
  )
}
