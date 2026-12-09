import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { NewsAusgabe } from '../../api/news'
import { leseZiel, type NewsZiel } from './linkZiele'
import { gruppiere } from './newsGruppen'
import { anzahlText, bereichStil, saison } from './newsStil'
import { quittiereNews, useNewsSeite } from './useNews'
import './werkoraNews.css'

/**
 * «Werkora News» — die Newsletter-Ausgaben als Übersicht, je Bereich gruppiert
 * (docs/specs/werkora-news.md §7). Läuft im Admin und in der Mitarbeiter-App; was
 * eine Person sieht, entscheidet der Server (Rolle, Module, Beta).
 *
 * Jeder Bereich trägt ein Symbol und eine eigene Farbe, eine Dezember-Ausgabe kommt
 * weihnachtlich (Schnee im Kopf, Gruss am Ende; `newsStil.ts`).
 *
 * Gruppiert nach Monat und Kalenderwoche (`newsGruppen.ts`).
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

const FLOCKEN = [6, 18, 31, 44, 57, 69, 82, 93]

function Schnee() {
  return (
    <span className="news-schnee" aria-hidden="true">
      {FLOCKEN.map((x, i) => (
        <span key={x} className="news-flocke" style={{ left: `${x}%`, animationDelay: `${(i * 0.7) % 4}s` }}>❄</span>
      ))}
    </span>
  )
}

function Ausgabe({ a, offen, onToggle, app, adminScreens, onZiel }: Props & {
  a: NewsAusgabe; offen: boolean; onToggle: () => void
}) {
  const weihnachten = saison(a.freigegeben_am) === 'weihnachten'
  const anzahl = a.bereiche.reduce((n, b) => n + b.items.length, 0)
  let lauf = 0
  return (
    <section className={`news-ausgabe${weihnachten ? ' is-weihnachten' : ''}${offen ? ' is-offen' : ''}`}>
      <button type="button" className="news-kopf" aria-expanded={offen} onClick={onToggle}>
        {weihnachten && <Schnee />}
        <span className="news-kopf-zeile">
          <span className="news-datum">{weihnachten ? '⭐ ' : ''}{datum(a.freigegeben_am)}</span>
          {a.ungelesen && <span className="news-neu">neu</span>}
          <span className="news-pfeil" aria-hidden="true">▾</span>
        </span>
        <span className="news-betreff">{a.subject}</span>
        {anzahl > 0 && <span className="news-anzahl">{weihnachten ? '🎁' : '🚀'} {anzahlText(anzahl)}</span>}
      </button>
      {offen && (
        <div className="news-inhalt">
          <p className="news-intro">{a.intro}</p>
          {a.bereiche.map(b => {
            const stil = bereichStil(b.name)
            return (
              <div key={b.name} className="news-bereich" style={{ '--news-ton': stil.farbton } as CSSProperties}>
                <h3 className="news-bereich-kopf">
                  <span className="news-bereich-symbol" aria-hidden="true">{stil.symbol}</span>
                  <span className="news-bereich-name">{b.name}</span>
                </h3>
                {b.items.map(i => {
                  const ziel = onZiel ? leseZiel(i.link, app, adminScreens ?? new Set()) : null
                  return (
                    <div
                      key={i.title}
                      className="news-item"
                      style={{ '--news-i': lauf++ } as CSSProperties}
                    >
                      <div className="news-item-titel">{i.title}</div>
                      <p className="news-item-text">{i.text}</p>
                      {ziel && onZiel && (
                        <button type="button" className="news-link" onClick={() => onZiel(ziel)}>Zeig mir das →</button>
                      )}
                    </div>
                  )
                })}
              </div>
            )
          })}
          {a.outro && <p className="news-intro">{a.outro}</p>}
          {weihnachten && (
            <p className="news-gruss">🎄 Schöne Festtage und einen guten Rutsch, dein Werkora-Team ⭐</p>
          )}
        </div>
      )}
    </section>
  )
}

export default function WerkoraNews(props: Props) {
  const [zu, setZu] = useState<Record<string, boolean>>({})
  const { data, isError, isPending } = useNewsSeite()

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
      {isPending && <div className="news-leer">Lädt …</div>}
      {isError && <div className="news-leer">News konnten nicht geladen werden. Bitte später nochmals versuchen.</div>}
      {!isPending && !isError && ausgaben.length === 0 && (
        <div className="news-leer">Noch keine News für euch. Sobald es Neues gibt, steht es hier.</div>
      )}
      {gruppiere(ausgaben).map(monat => (
        <section key={monat.key} className="news-monat" aria-label={monat.titel}>
          <h2 className="news-monat-kopf">{monat.titel}</h2>
          {monat.wochen.map(woche => (
            <div key={woche.kw} className="news-woche">
              <div className="news-woche-kopf">KW {woche.kw}</div>
              {woche.ausgaben.map(a => {
                const erste = a.key === ausgaben[0].key
                return (
                  <Ausgabe
                    key={a.key} {...props} a={a}
                    offen={zu[a.key] === undefined ? erste : !zu[a.key]}
                    onToggle={() => setZu(z => ({ ...z, [a.key]: (z[a.key] === undefined ? erste : !z[a.key]) }))}
                  />
                )
              })}
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}
