// Prüfkarte eines Griesser-Produktblocks (Beta `griesser_pruefmaske`): Kommissionsnummer,
// Bezeichnung und Farbe im Kopf, die Positionen als Tabelle unter ihren
// Raum-Überschriften. Jede angehakte Position wird eine eigene Offert-Zeile; Produkt und
// Farbe stehen dort einmal als Titel darüber (`gruppe`, pdfExtractionRows.ts).
// Der Zustand bleibt im PdfExtractionReviewModal, hier wird nur gezeichnet.
import { useState } from 'react'
import { fmtCHF } from '../utils/format'
import { parseNum, vkFromEk } from '../utils/quotePricing'
import type { PositionState, RowState } from './pdfExtractionRows'
import { raumGruppen, splitRaum, teileProduktname } from './pdfExtractionRows'
import './griesserPruefKarte.css'

interface Props {
  nummer: number
  row: RowState
  kategorien: string[]
  offen: boolean
  totals: { ek: number; vk: number }
  onToggle: () => void
  onRow: (patch: Partial<RowState>) => void
  onCategory: (category: string) => void
  onPosition: (k: number, patch: Partial<PositionState>) => void
  onAddPosition: () => void
  onRemovePosition: (k: number) => void
}

export function GriesserPruefKarte({
  nummer, row, kategorien, offen, totals,
  onToggle, onRow, onCategory, onPosition, onAddPosition, onRemovePosition,
}: Props) {
  const [artikelOffen, setArtikelOffen] = useState(false)
  const { kn, bezeichnung } = teileProduktname(row.name)
  const pct = parseNum(row.margin_pct)
  const gewaehlt = row.positions.filter(p => p.selected).length

  // Bezeichnung editieren, ohne die Kommissionsnummer zu verlieren.
  function setBezeichnung(text: string) {
    onRow({ name: kn ? `${kn} ${text}` : text })
  }

  // Die Zelle zeigt das Label ohne Raum-Vorsatz — der steht als Überschrift darüber.
  function setRest(k: number, p: PositionState, rest: string) {
    const { raum } = splitRaum(p.label)
    onPosition(k, { label: raum ? `${raum} ${rest}` : rest })
  }

  return (
    <div className={offen ? 'gp-karte gp-karte-offen' : 'gp-karte'}>
      <div className="gp-kopf">
        <div className="gp-titel">
          <span className="gp-kicker">
            Produkt {nummer}{offen ? '' : ` · ${gewaehlt} ${gewaehlt === 1 ? 'Position' : 'Positionen'}`}
          </span>
          <div className="gp-titel-zeile">
            {kn && <span className="gp-kn">{kn}</span>}
            <input
              className="gp-name"
              aria-label="Produkt"
              value={bezeichnung}
              onChange={e => setBezeichnung(e.target.value)}
            />
          </div>
        </div>
        <input
          className="gp-farbe"
          aria-label="Farbe"
          placeholder="Farbe"
          value={row.color}
          onChange={e => onRow({ color: e.target.value })}
        />
        <div className="gp-preis">
          <select
            className="admin-form-select"
            aria-label="Warengruppe"
            value={row.category}
            onChange={e => onCategory(e.target.value)}
            disabled={kategorien.length === 0}
          >
            <option value="">Warengruppe wählen</option>
            {kategorien.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <input
            className="admin-form-input"
            aria-label="Aufschlag %"
            value={row.margin_pct}
            onChange={e => onRow({ margin_pct: e.target.value })}
          />
          <span className="gp-kicker">%</span>
        </div>
        {!offen && <span className="gp-vk-kopf">VK {fmtCHF(totals.vk)}</span>}
        <button
          type="button"
          className="gp-auf"
          onClick={onToggle}
          aria-expanded={offen}
          title={offen ? 'Einklappen' : 'Aufklappen'}
        >
          {offen ? '▾' : '▸'}
        </button>
      </div>

      {offen && (
        <>
          <div className="gp-artikel">
            {artikelOffen ? (
              <textarea
                className="admin-form-input"
                aria-label="Artikeltext"
                value={row.description}
                onChange={e => onRow({ description: e.target.value })}
              />
            ) : (
              <span>{row.description || 'Kein Artikeltext'}</span>
            )}
            <button type="button" className="gp-link" onClick={() => setArtikelOffen(o => !o)}>
              {artikelOffen ? 'Fertig' : '✎ Artikeltext'}
            </button>
          </div>

          <table className="gp-tabelle">
            <thead>
              <tr>
                <th style={{ width: 28 }} />
                <th style={{ width: 52 }}>POS</th>
                <th>Masse und Antrieb</th>
                <th className="gp-zahl">EK</th>
                <th className="gp-zahl">VK</th>
                <th style={{ width: 28 }} />
              </tr>
            </thead>
            <tbody>
              {raumGruppen(row.positions).flatMap(g => [
                ...(g.titel
                  ? [<tr key={`g-${g.indizes[0]}`} className="gp-raum"><td /><td colSpan={5}>{g.titel}</td></tr>]
                  : []),
                ...g.indizes.map(k => {
                  const p = row.positions[k]
                  const rest = g.titel === 'Mehr-/Minderpreise' ? p.label : splitRaum(p.label).rest
                  return (
                    <tr key={k} className={p.selected ? undefined : 'gp-abgewaehlt'}>
                      <td>
                        <input
                          type="checkbox"
                          checked={p.selected}
                          onChange={e => onPosition(k, { selected: e.target.checked })}
                          title="In die Offerte übernehmen"
                        />
                      </td>
                      <td className="gp-pos">{p.pos || '–'}</td>
                      <td>
                        <input
                          className="gp-zelle"
                          aria-label="Bezeichnung"
                          placeholder="Bezeichnung"
                          value={rest}
                          onChange={e => (g.titel === 'Mehr-/Minderpreise'
                            ? onPosition(k, { label: e.target.value })
                            : setRest(k, p, e.target.value))}
                          disabled={!p.selected}
                        />
                      </td>
                      <td className="gp-zahl">
                        <input
                          className="gp-zelle gp-zahl"
                          aria-label="EK"
                          value={p.ek_price}
                          onChange={e => onPosition(k, { ek_price: e.target.value })}
                          disabled={!p.selected}
                        />
                      </td>
                      <td className="gp-zahl">{fmtCHF(vkFromEk(parseNum(p.ek_price), pct))}</td>
                      <td>
                        <button
                          type="button"
                          className="gp-weg"
                          onClick={() => onRemovePosition(k)}
                          title="Position entfernen"
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  )
                }),
              ])}
            </tbody>
          </table>

          <div className="gp-fuss">
            <button type="button" className="gp-link" onClick={onAddPosition}>+ Position</button>
            <span className="gp-fuss-luecke" />
            <span>EK</span><strong>{fmtCHF(totals.ek)}</strong>
            <span>→ VK</span><strong>{fmtCHF(totals.vk)}</strong>
          </div>
        </>
      )}
    </div>
  )
}

/** Kopfzeile über allen Karten: Anzahl, Summen und ob die Gegenprobe gegen die
 *  gedruckten Zwischentotale aufging (Warnungen stehen sonst darüber). */
export function GriesserSumme({ produkte, positionen, gewaehlt, ek, vk, stimmt }: {
  produkte: number; positionen: number; gewaehlt: number; ek: number; vk: number; stimmt: boolean
}) {
  return (
    <div className="gp-summe">
      <div><div className="gp-kicker">Produkte</div><div className="gp-summe-wert">{produkte}</div></div>
      <div><div className="gp-kicker">Positionen</div><div className="gp-summe-wert">{gewaehlt} von {positionen}</div></div>
      <div><div className="gp-kicker">EK netto</div><div className="gp-summe-wert">{fmtCHF(ek)}</div></div>
      <div><div className="gp-kicker">VK</div><div className="gp-summe-wert">{fmtCHF(vk)}</div></div>
      {stimmt && <span className="gp-ok">✓ Positionen stimmen mit den Zwischentotalen der Griesser-Offerte</span>}
    </div>
  )
}
