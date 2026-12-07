import type { MonteurProject } from '../../shared/projectDetail/types'

// Kontakte im Projekt-Detail der Monteur-App, Baustellenkontakt zuerst — aus
// ProjekteScreen.tsx gezogen (tech-schulden-2026-12.md §6 Charge U Punkt 3).

function TelefonIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.62 3.38 2 2 0 0 1 3.62 1.22h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.82a16 16 0 0 0 6.29 6.29l.95-.95a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>
    </svg>
  )
}

export function KontakteKarte({ kontakte }: { kontakte: MonteurProject['kontakte'] }) {
  return (
    <div className="projekte-detail-card">
      <div className="projekte-detail-title">Kontakte</div>
      {[...kontakte]
        .sort((a, b) => Number(!!b.is_site_contact) - Number(!!a.is_site_contact))
        .map((k, i) => (
        <div
          key={i}
          className="projekte-kontakt-item"
          style={k.is_site_contact ? { background: '#fff8e6', border: '1.5px solid #f5a623', borderRadius: 'var(--radius-sm)', padding: 10, marginBottom: 8 } : undefined}
        >
          <div className="projekte-kontakt-item-header">
            <span className="projekte-kontakt-item-name">{k.name}</span>
            {k.is_site_contact && (
              <span
                className="projekte-kontakt-item-rolle"
                style={{ background: '#f5a623', color: '#fff', fontWeight: 600 }}
              >
                ★ Vor Ort
              </span>
            )}
            {k.from_customer
              ? <span className="projekte-kontakt-item-rolle">Kunde (keine Ansprechperson hinterlegt)</span>
              : k.kommentar && <span className="projekte-kontakt-item-rolle">{k.kommentar}</span>}
          </div>
          <div className="projekte-kontakt-item-links">
            {k.telefon && (
              <a className="projekte-kontakt-link-btn" href={`tel:${k.telefon}`}>
                <TelefonIcon />
                {k.telefon}
              </a>
            )}
            {/* Zweite Nummer (Festnetz, WW-110) — eigener Anruf-Knopf. */}
            {k.festnetz && k.festnetz !== k.telefon && (
              <a className="projekte-kontakt-link-btn" href={`tel:${k.festnetz}`}>
                <TelefonIcon />
                {k.festnetz}
              </a>
            )}
            {k.email && (
              <a className="projekte-kontakt-link-btn" href={`mailto:${k.email}`}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                  <polyline points="22,6 12,13 2,6"/>
                </svg>
                {k.email}
              </a>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
