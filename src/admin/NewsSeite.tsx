import WerkoraNews from '../shared/news/WerkoraNews'
import { SCREEN_TITLES } from './screenTitles'
import type { AdminScreen } from './useAdminNav'

/**
 * «Werkora News» im Admin (docs/specs/werkora-news.md §7).
 *
 * Auf dem Handy trägt die Mobile-Topbar schon «Werkora News»; ein eigener
 * Seitentitel stünde dort ein zweites Mal direkt darunter. Am Desktop gibt es
 * diese Topbar-Zeile nicht, dort bleibt der Seitentitel.
 */
const ADMIN_SCREENS: ReadonlySet<string> = new Set(Object.keys(SCREEN_TITLES))

export default function NewsSeite({ onNav, compact }: {
  onNav: (screen: AdminScreen) => void
  compact: boolean
}) {
  return (
    <div className="admin-page">
      {!compact && (
        <div className="admin-page-header">
          <div>
            <div className="admin-page-title">Werkora News</div>
          </div>
        </div>
      )}
      <WerkoraNews app="admin" adminScreens={ADMIN_SCREENS} onZiel={z => onNav(z.screen as AdminScreen)} />
    </div>
  )
}
