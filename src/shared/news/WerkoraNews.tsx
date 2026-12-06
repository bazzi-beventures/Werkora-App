import { useEffect, useRef, useState } from 'react'
import type { NewsAusgabe } from '../../api/news'
import { leseZiel, type NewsZiel } from './linkZiele'
import { quittiereNews, useNewsSeite } from './useNews'
import './werkoraNews.css'

/**
 * «Werkora News» — die Newsletter-Ausgaben als Übersicht, je Bereich gruppiert
 * (docs/specs/werkora-news.md §7). Läuft im Admin und in der Mitarbeiter-App; was
 * eine Person sieht, entscheidet der Server (Rolle, Module, Beta).
 *
 * Die neueste Ausgabe ist offen, ältere klappen auf Klick auf. Die Seite wird
 * nach dem ersten Laden quittiert — die «neu»-Markierungen bleiben auf der offenen Seite stehen.
 */
interface Props {
  app: 'admin' | 'pwa'
  /** Bekannte Admin-Screens; ein anderer `link` zeigt keinen Knopf. */
  adminScreens?: ReadonlySet<string>
  onZiel?: (ziel: NewsZiel) => void
}

function datum(iso: string): string {
  const [j, m, t] = iso.split('-')
  return `${Number(t)}.${Number(m)}.${j}`
}

function Ausgabe({ a, offen, onToggle, app, adminScreens, onZiel }: Props & {
  a: NewsAusgabe; offen: boolean; onToggle: () => void
}) {
  return (
    <section className="news-ausgabe">
      <button type="button" className="news-kopf" aria-expanded={offen} onClick={onToggle}>
        <span className="news-datum">{datum(a.freigegeben_am)}</span>
        <span className="news-betreff">{a.subject}</span>
        {a.ungelesen && <span className="news-neu">neu</span>}
      </button>
      {offen && (
        <div className="news-inhalt">
          <p className="news-intro">{a.intro}</p>
          {a.bereiche.map(b => (
            <div key={b.name} className="news-bereich">
              <h3 className="news-bereich-name">{b.name}</h3>
              {b.items.map(i => {
                const ziel = onZiel ? leseZiel(i.link, app, adminScreens ?? new Set()) : null
                return (
                  <div key={i.title} className={`news-item${i.aktiv ? '' : ' is-inaktiv'}`}>
                    <div className="news-item-titel">{i.title}</div>
                    <p className="news-item-text">{i.text}</p>
                    {!i.aktiv && <div className="news-hinweis">Modul bei euch nicht aktiv</div>}
                    {i.aktiv && ziel && onZiel && (
                      <button type="button" className="news-link" onClick={() => onZiel(ziel)}>Zeig mir das →</button>
                    )}
                  </div>
                )
              })}
            </div>
          ))}
          {a.outro && <p className="news-intro">{a.outro}</p>}
        </div>
      )}
    </section>
  )
}

export default function WerkoraNews(props: Props) {
  const [alle, setAlle] = useState(false)
  const [zu, setZu] = useState<Record<string, boolean>>({})
  const { data, isError, isPending } = useNewsSeite(alle)

  // Erst nach dem Laden quittieren: sonst könnte der Gelesen-Stand vor der Antwort
  // gesetzt sein, und die Seite zeigte nichts als «neu».
  const quittiert = useRef(false)
  useEffect(() => {
    if (!data || quittiert.current) return
    quittiert.current = true
    void quittiereNews()
  }, [data])

  const ausgaben = data?.ausgaben ?? []
  return (
    <div className={`news-root${props.app === 'admin' ? ' is-admin' : ''}`}>
      <label className="news-schalter">
        <input type="checkbox" checked={alle} onChange={e => setAlle(e.target.checked)} />
        Auch andere Bereiche zeigen
      </label>
      {isPending && <div className="news-leer">Lädt …</div>}
      {isError && <div className="news-leer">News konnten nicht geladen werden. Bitte später nochmals versuchen.</div>}
      {!isPending && !isError && ausgaben.length === 0 && (
        <div className="news-leer">Noch keine News für euch. Sobald es Neues gibt, steht es hier.</div>
      )}
      {ausgaben.map((a, i) => (
        <Ausgabe
          key={a.key} {...props} a={a}
          offen={zu[a.key] === undefined ? i === 0 : !zu[a.key]}
          onToggle={() => setZu(z => ({ ...z, [a.key]: (z[a.key] === undefined ? i === 0 : !z[a.key]) }))}
        />
      ))}
    </div>
  )
}
