/** Kachel «Fehlt etwas?» auf der Startseite der Monteur-App (docs/specs/fehlt-meldung.md §7). */
export function FehltKachel({ onOpen }: { onOpen: () => void }) {
  return (
    <div className="tile tile-amber tile-full" onClick={onOpen}>
      <div className="tile-icon tile-icon-amber">
        <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-amber)" strokeWidth="1.8">
          <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9 9 0 0 1-3.8-.9L3 21l2-5.2a8.4 8.4 0 1 1 16-4.3z"/>
          <path d="M12 8v4M12 15.5v.01"/>
        </svg>
      </div>
      <div>
        <div className="tile-label">Fehlt etwas?</div>
        <div className="tile-desc">Fehlendes Teil kurz melden</div>
      </div>
      <div className="tile-arrow">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 8h10M9 4l4 4-4 4"/>
        </svg>
      </div>
    </div>
  )
}
