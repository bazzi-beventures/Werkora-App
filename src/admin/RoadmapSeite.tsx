import Roadmap from '../shared/Roadmap'

/**
 * «Wünsche & Roadmap» im Admin (docs/specs/feature-anfragen.md §5).
 * admin-page-wide: das Board hat sechs Spalten à mindestens 200px. Bei den 1200px
 * von .admin-page lief «Verfügbar» rechts aus dem Bild und war nur per
 * Scrollbalken erreichbar — auch auf einem Bildschirm mit reichlich Platz. Quer
 * scrollt das Board jetzt nur noch, wenn es wirklich eng ist.
 */
export default function RoadmapSeite({ userId, role, compact }: { userId: string; role: string; compact: boolean }) {
  return (
    <div className="admin-page admin-page-wide">
      <div className="admin-page-header">
        <div>
          <div className="admin-page-title">Wünsche &amp; Roadmap</div>
          <div className="admin-page-subtitle">
            Was angefragt ist, wie es steht — und was euer Betrieb sich gewünscht hat.
          </div>
        </div>
      </div>
      <Roadmap userId={userId} role={role} appContext="admin" compact={compact} />
    </div>
  )
}
