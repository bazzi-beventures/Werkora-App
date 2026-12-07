import { zeitpunktText, type ZuletztEintrag } from './zuletztGeoeffnet'
import './zuletztGeoeffnet.css'

/** Knopf für die Kopfzeile der Projektliste. */
export function ZuletztKnopf({ offen, onToggle }: { offen: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className={`admin-btn admin-btn-sm ${offen ? 'admin-btn-primary' : 'admin-btn-secondary'}`}
      aria-pressed={offen}
      aria-controls="zuletzt-geoeffnet"
      onClick={onToggle}
    >
      🕘 Zuletzt geöffnet
    </button>
  )
}

/** Die Liste selbst: Zeitpunkt, Nummer, Name, Kunde — ein Klick öffnet das Projekt. */
export function ZuletztListe({ eintraege, onOpen }: {
  eintraege: readonly ZuletztEintrag[]
  onOpen: (id: string) => void
}) {
  const now = new Date()
  return (
    <section id="zuletzt-geoeffnet" className="zuletzt-geoeffnet" aria-label="Zuletzt geöffnete Projekte">
      <div className="zuletzt-geoeffnet-titel">
        Zuletzt geöffnet <span className="zuletzt-geoeffnet-hinweis">· nur auf diesem Gerät, höchstens 30</span>
      </div>
      {eintraege.length === 0 ? (
        <div className="zuletzt-geoeffnet-leer">Noch keine Projekte geöffnet.</div>
      ) : (
        <ul className="zuletzt-geoeffnet-liste">
          {eintraege.map(e => (
            <li key={e.id}>
              <button type="button" className="zuletzt-geoeffnet-zeile" onClick={() => onOpen(e.id)}>
                <span className="zuletzt-geoeffnet-zeit">{zeitpunktText(e.at, now)}</span>
                <span className="zuletzt-geoeffnet-name">
                  {e.nummer && <span className="zuletzt-geoeffnet-nummer">{e.nummer}</span>}
                  {e.name}
                </span>
                <span className="zuletzt-geoeffnet-kunde">{e.kunde ?? ''}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
