import WerkoraNews from '../shared/news/WerkoraNews'
import type { PwaZiel } from '../shared/news/linkZiele'

/**
 * «Werkora News» in der Mitarbeiter-PWA (docs/specs/werkora-news.md §7). Wie die
 * Roadmap kein Tab in der unteren Leiste, sondern über das Profil erreichbar.
 */
interface Props {
  logoUrl?: string
  onBack: () => void
  onZiel: (screen: PwaZiel) => void
}

export default function NewsScreen({ logoUrl, onBack, onZiel }: Props) {
  return (
    <div className="app-screen">
      <div className="inner-header">
        <div className="back-btn" onClick={onBack}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </div>
        <div className="inner-title">Werkora News</div>
        {logoUrl && <img src={logoUrl} alt="Logo" className="header-logo" />}
      </div>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 16 }}>
        <WerkoraNews app="pwa" onZiel={z => { if (z.app === 'pwa') onZiel(z.screen) }} />
      </div>
    </div>
  )
}
