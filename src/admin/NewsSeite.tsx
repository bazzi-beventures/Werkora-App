import WerkoraNews from '../shared/news/WerkoraNews'
import { SCREEN_TITLES } from './screenTitles'
import type { AdminScreen } from './useAdminNav'

/** «Werkora News» im Admin (docs/specs/werkora-news.md §7). */
const ADMIN_SCREENS: ReadonlySet<string> = new Set(Object.keys(SCREEN_TITLES))

export default function NewsSeite({ onNav }: { onNav: (screen: AdminScreen) => void }) {
  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <div className="admin-page-title">Werkora News</div>
          <div className="admin-page-subtitle">Was in Werkora neu ist — nur das, was euch betrifft.</div>
        </div>
      </div>
      <WerkoraNews app="admin" adminScreens={ADMIN_SCREENS} onZiel={z => onNav(z.screen as AdminScreen)} />
    </div>
  )
}
