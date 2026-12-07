import type { StaffChoiceOption } from '../api/chat'

// ─── Personen-Auswahl im Rapport-Chat ────────────────────────────────────────
//
// docs/specs/rapport-bot-guardrails.md §4.2: passt ein Name auf mehrere
// Mitarbeiter («Peter»), fragt der Server mit `action_taken: 'staff_choice'`
// zurück, und der Monteur tippt die gemeinte Person an. Früher nahm der Server
// still den ersten Treffer — die Stunden landeten bei der falschen Person.

export function PersonenAuswahl({ optionen, onWahl }: {
  optionen: StaffChoiceOption[] | null
  onWahl: (opt: StaffChoiceOption) => void
}) {
  if (!optionen) return null
  return (
    <div className="disambig-buttons" data-testid="personen-auswahl">
      {optionen.map(opt => (
        <button key={opt.staff_id} className="disambig-btn" onClick={() => onWahl(opt)}>
          {opt.name}
        </button>
      ))}
    </div>
  )
}
