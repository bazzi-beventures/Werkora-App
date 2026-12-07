// Untere Navigation der Projekt-Ansicht (Liste und Detail, identisch) — aus
// ProjekteScreen.tsx gezogen (tech-schulden-2026-12.md §6 Charge U Punkt 3), wo sie
// zweimal wortgleich stand.

interface Props {
  onNavHome: () => void
  onNavArbeitszeit: () => void
  onNavProfile: () => void
}

export function ProjekteNavBar({ onNavHome, onNavArbeitszeit, onNavProfile }: Props) {
  return (
    <div className="nav-bar">
      <div className="nav-item" onClick={onNavHome}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
        </svg>
        <span>Home</span>
      </div>
      <div className="nav-item" onClick={onNavArbeitszeit}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="12" r="10"/>
          <polyline points="12 6 12 12 16 14"/>
        </svg>
        <span>Arbeitszeit</span>
      </div>
      <div className="nav-item active">
        <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="1.8">
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
          <path d="M9 22V12h6v10"/>
        </svg>
        <span>Projekte</span>
      </div>
      <div className="nav-item" onClick={onNavProfile}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
          <circle cx="12" cy="7" r="4"/>
        </svg>
        <span>Profil</span>
      </div>
    </div>
  )
}
