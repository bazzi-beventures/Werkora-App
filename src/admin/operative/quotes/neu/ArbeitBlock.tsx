// Block «Arbeit» der Maske «Offerte neu»: eine Karte je Funktion mit Stunden, Ansatz
// und Zeilentotal. Der Ansatz kommt wie bisher aus der Funktion (Personal →
// Stundensätze); neu steht er sichtbar in der Zeile statt nur in der Auswahlliste.
//
// Erstellen und Bearbeiten teilen den Block (docs/specs/offerte-neu.md §7). Die Zeilen
// unterscheiden sich nur im Ansatz: beim Erstellen eine Zahl aus der Funktion (nicht
// editierbar), beim Bearbeiten der gespeicherte Text, den man überschreiben kann —
// wie in der alten Bearbeiten-Maske.

import { fmtCHF } from '../../../utils/format'
import { lineTotal, parseNum } from '../../../utils/quotePricing'
import type { RowList } from '../useRowList'
import type { EditLaborRow, LaborRow, StaffRole } from '../quoteTypes'
import { BlockKopf, Feld, Marke, Rechenwert, ZeilenMenu } from './Bausteine'

type Lohnzeile = LaborRow | EditLaborRow

/** Ansatz als Zahl; ein leeres Textfeld ist «noch keiner». */
function ansatz(row: Lohnzeile): number | null {
  if (typeof row.unit_price === 'string') return row.unit_price.trim() ? parseNum(row.unit_price) : null
  return row.unit_price
}

function lohnSumme(rows: Lohnzeile[]): number {
  return rows.reduce((s, r) => {
    const a = ansatz(r)
    return s + (a == null ? 0 : lineTotal(parseNum(r.quantity), a))
  }, 0)
}

/** Erstellen: Ansatz kommt aus der Funktion. */
interface Erstellen { modus: 'erstellen'; labor: RowList<LaborRow> }
/** Bearbeiten: Ansatz ist ein Feld; eine Funktion setzt ihn, Überschreiben bleibt möglich. */
interface Bearbeiten { modus: 'bearbeiten'; labor: RowList<EditLaborRow> }

export function ArbeitBlock({ roles, montageEnabled, summe, rabattHinweis, ...zeilen }: (Erstellen | Bearbeiten) & {
  roles: StaffRole[]
  montageEnabled: boolean
  /** Summe aus der Vorschau; ohne sie die lokal gerechnete. */
  summe: number | null
  rabattHinweis?: string
}) {
  const rows: Lohnzeile[] = zeilen.labor.rows

  function funktion(i: number, name: string) {
    const rate = roles.find(r => r.name === name)?.hourly_rate
    if (zeilen.modus === 'erstellen') zeilen.labor.update(i, { description: name, unit_price: rate ?? null })
    // Wie die alte Bearbeiten-Maske: ohne Satz der Funktion bleibt der Ansatz stehen.
    else zeilen.labor.update(i, rate == null ? { description: name } : { description: name, unit_price: String(rate) })
  }
  function hinzufuegen() {
    if (zeilen.modus === 'erstellen') zeilen.labor.add({ description: '', quantity: '', unit_price: null, hidden: false })
    else zeilen.labor.add({ description: '', quantity: '', unit_price: '', hidden: false })
  }
  const update = (i: number, patch: { quantity?: string; hidden?: boolean }) =>
    zeilen.modus === 'erstellen' ? zeilen.labor.update(i, patch) : zeilen.labor.update(i, patch)

  return (
    <section className="on-block" aria-label="Arbeit">
      <BlockKopf titel="Arbeit" summe={summe ?? lohnSumme(rows)} hinweis={rabattHinweis} />
      {rows.map((row, i) => {
        const a = ansatz(row)
        const total = a == null ? null : lineTotal(parseNum(row.quantity), a)
        // Eine gespeicherte Funktion, die es unter Personal nicht mehr gibt (umbenannt,
        // gelöscht), bleibt wählbar — sonst zeigte die Auswahl «Funktion wählen…».
        const unbekannt = !!row.description && !roles.some(r => r.name === row.description)
        return (
          <div key={i} className="on-karte">
            <div className="on-karte-kopf">
              <select
                className="admin-form-select"
                aria-label="Funktion"
                value={row.description}
                onChange={e => funktion(i, e.target.value)}
              >
                <option value="">Funktion wählen…</option>
                {unbekannt && <option value={row.description}>{row.description}</option>}
                {roles.map(r => (
                  <option key={r.name} value={r.name}>{r.name}{r.job_title ? ` — ${r.job_title}` : ''}</option>
                ))}
              </select>
              <ZeilenMenu aktionen={[
                { label: 'Kopieren', onClick: () => zeilen.labor.kopieren(i) },
                ...(montageEnabled ? [{
                  label: 'In Produktpreise einrechnen (verstecken)',
                  an: !!row.hidden,
                  onClick: () => update(i, { hidden: !row.hidden }),
                }] : []),
                { label: 'Entfernen', gefahr: true, onClick: () => zeilen.labor.remove(i) },
              ]} />
            </div>
            <div className="on-felder on-felder-3">
              <Feld label="Stunden" zahl value={row.quantity} onChange={v => update(i, { quantity: v })} />
              {zeilen.modus === 'bearbeiten'
                ? <Feld label="Ansatz/h" zahl value={zeilen.labor.rows[i].unit_price}
                    onChange={v => zeilen.labor.update(i, { unit_price: v })} />
                : <Rechenwert label="Ansatz/h" betrag={a} />}
              <Rechenwert label="Total" betrag={total} />
            </div>
            {row.hidden && (
              <p className="on-karte-fuss">
                <Marke ton="warn">versteckt</Marke>
                Steht nicht als eigene Zeile auf der Offerte, sondern wird in die Produktpreise eingerechnet
                {total != null ? ` (${fmtCHF(total)})` : ''}.
              </p>
            )}
          </div>
        )
      })}
      <div className="on-knoepfe">
        <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={hinzufuegen}>+ Funktion</button>
      </div>
    </section>
  )
}
