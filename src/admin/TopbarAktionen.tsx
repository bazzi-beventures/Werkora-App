import type { Theme } from '../theme'
import './topbarAktionen.css'

/**
 * Rechts oben im Admin: Darstellung (Hell/Dunkel) und «Mein Profil».
 *
 * Das Profil (Darstellung, Push-Benachrichtigungen, Wünsche & Roadmap,
 * Abmelden) war bis hierhin nur über einen Klick auf den eigenen Namen unten
 * in der Leiste erreichbar und wurde dort übersehen — wer es suchte, fand es
 * nur in der Mitarbeiter-App. Der Avatar oben rechts ist die Stelle, an der man
 * es aus anderen Web-Apps kennt.
 */
interface Props {
  theme: Theme
  onToggleTheme: () => void
  displayName: string
  profilAktiv: boolean
  onOpenProfil: () => void
}

function initialen(name: string): string {
  return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
}

export default function TopbarAktionen({ theme, onToggleTheme, displayName, profilAktiv, onOpenProfil }: Props) {
  return (
    <>
      <button
        type="button"
        className="admin-btn-icon admin-theme-toggle"
        onClick={onToggleTheme}
        title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
        aria-label="Theme wechseln"
      >
        {theme === 'dark' ? (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="4"/>
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>
          </svg>
        ) : (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"/>
          </svg>
        )}
      </button>
      <button
        type="button"
        className={`admin-topbar-profil${profilAktiv ? ' is-active' : ''}`}
        onClick={onOpenProfil}
        title="Mein Profil: Darstellung, Benachrichtigungen, Abmelden"
        aria-label="Mein Profil"
      >
        {initialen(displayName)}
      </button>
    </>
  )
}
