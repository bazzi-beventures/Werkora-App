// «Mein Fahrzeug» in der Monteur-App (Indirect Materials, docs/specs/indirect-materials.md §8).
//
// Lesen: Fahrzeug mit Kennzeichen und Terminen, Liste an Bord, persönliches Werkzeug —
// ohne Anschaffungswerte. Bestätigen: offene Übergabe oder Rücknahme mit Unterschrift.
// Melden: je Zeile «Defekt» oder «Verloren». Inventur: eine zugeteilte Inventur ausfüllen
// und einreichen (§9). Ohne Netz zeigt der Screen den Stand aus dem Lesepaket mit
// `OfflineStandBadge`; Bestätigen, Melden und Inventur sind dann gesperrt, nicht abgelehnt
// (docs/specs/offline-modus.md).
import { useState } from 'react'
import type { UserInfo } from '../api/auth'
import { erfasseMeineInventur } from '../api/indirectMaterialsMein'
import type { MeinGegenstand } from '../api/indirectMaterialsMein'
import { OfflineStandBadge } from '../shared/OfflineStandBadge'
import { useOnline } from '../shared/useOnline'
import { toDateStr } from '../admin/utils/calendarHelpers'
import { InventurZaehlen } from './InventurZaehlen'
import { MeldenDialog } from './MeldenDialog'
import { datum, faellig, fahrzeugName, kachelTitel, MELDUNG_TEXT, menge, nummern, termine } from './meinModell'
import { meinFahrzeugNeuLaden, useMeinFahrzeug } from './useMeinFahrzeug'
import { VorgangBestaetigen } from './VorgangBestaetigen'
import './meinFahrzeug.css'

function Zeile({ g, online, onMelden }: { g: MeinGegenstand; online: boolean; onMelden: (g: MeinGegenstand) => void }) {
  const unter = [nummern(g), menge(g), g.naechste_pruefung_am && `Prüfung ${datum(g.naechste_pruefung_am)}`]
    .filter(Boolean).join(' · ')
  return (
    <li className="mein-zeile">
      {g.image_url ? <img className="mein-bild" src={g.image_url} alt="" /> : <div className="mein-bild" />}
      <div className="mein-zeile-text">
        <div>{g.bezeichnung}</div>
        {unter && <div className="mein-leise">{unter}</div>}
        {g.gemeldet && <div className="mein-gemeldet">{MELDUNG_TEXT[g.gemeldet]}</div>}
      </div>
      {!g.gemeldet && (
        <button className="mein-melden" disabled={!online} onClick={() => onMelden(g)}
          title={online ? undefined : 'Melden geht nur mit Verbindung'}>
          Melden
        </button>
      )}
    </li>
  )
}

export default function MeinFahrzeugScreen({ user, onBack }: { user: UserInfo; onBack: () => void }) {
  const { data, isPending, error } = useMeinFahrzeug(user)
  const online = useOnline()
  const [melden, setMelden] = useState<MeinGegenstand | null>(null)
  const [hinweis, setHinweis] = useState('')
  const heute = toDateStr(new Date())
  const mein = data?.mein

  async function fertig(text: string) {
    setMelden(null)
    setHinweis(text)
    await meinFahrzeugNeuLaden()
  }

  return (
    <div className="app-screen">
      <div className="home-header">
        <div className="home-header-top">
          <div>
            <div className="home-greeting">Indirect Materials</div>
            <div className="home-name">{mein ? kachelTitel(mein) : 'Mein Fahrzeug'}</div>
          </div>
          <button className="home-theme-btn" onClick={onBack} aria-label="Zurück">←</button>
        </div>
      </div>

      <div className="home-scroll mein-inhalt">
        {data?.offlineSeit && <OfflineStandBadge savedAt={data.offlineSeit} />}
        {hinweis && <p className="mein-hinweis" role="status">{hinweis}</p>}
        {isPending && <p className="mein-leise mein-mitte">Laden…</p>}
        {error && !mein && (
          <p className="mein-fehler mein-mitte">
            {error instanceof Error ? error.message : 'Laden fehlgeschlagen'}
          </p>
        )}
        {mein && !mein.hat_etwas && (
          <p className="mein-leise mein-mitte">Dir ist im Moment kein Fahrzeug und kein Werkzeug zugeteilt.</p>
        )}

        {mein?.offene_vorgaenge.map(v => (
          <VorgangBestaetigen key={v.id} vorgang={v} online={online}
            onFertig={() => void fertig('Bestätigt. Das Protokoll liegt beim Büro.')} />
        ))}

        {mein?.inventuren.map(c => (
          <section key={c.id} className="mein-karte mein-karte-offen" aria-label={`Inventur ${c.ort_name}`}>
            <div className="mein-karte-kopf">
              <strong>Inventur: {c.ort_name}</strong>
              <span className="mein-leise">{datum(c.started_at)}</span>
            </div>
            {c.notiz && <div className="mein-leise">{c.notiz}</div>}
            <p className="mein-leise">Geh die Liste durch. Einreichen ändert nichts am Bestand, das Büro schaut die Abweichungen an.</p>
            <InventurZaehlen positionen={c.positionen} funde={c.funde} gesperrt={!online}
              gesperrtText="Inventur speichern geht nur mit Verbindung."
              onSpeichern={async body => {
                await erfasseMeineInventur(c.id, body)
                await fertig(body.einreichen ? 'Eingereicht. Das Büro schliesst die Inventur ab.' : 'Zwischengespeichert.')
              }} />
          </section>
        ))}

        {mein?.fahrzeuge.map(f => (
          <section key={f.id} className="mein-karte" aria-label={fahrzeugName(f)}>
            <div className="mein-karte-kopf">
              <strong>{fahrzeugName(f)}</strong>
              {f.marke_modell && <span className="mein-leise">{f.marke_modell}</span>}
            </div>
            {termine(f).map(t => (
              <div key={t.label} className={faellig(t.iso, heute) ? 'mein-faellig' : 'mein-leise'}>
                {t.label}: {t.datum}{faellig(t.iso, heute) ? ' — fällig' : ''}
              </div>
            ))}
            <h4 className="mein-titel">An Bord</h4>
            {f.an_bord.length === 0
              ? <p className="mein-leise">Auf diesem Fahrzeug ist nichts erfasst.</p>
              : <ul className="mein-liste">{f.an_bord.map(g => (
                <Zeile key={g.indirect_material_id} g={g} online={online} onMelden={setMelden} />
              ))}</ul>}
          </section>
        ))}

        {mein && mein.persoenlich.length > 0 && (
          <section className="mein-karte" aria-label="Persönliches Werkzeug">
            <h4 className="mein-titel">Persönliches Werkzeug</h4>
            <ul className="mein-liste">{mein.persoenlich.map(g => (
              <Zeile key={g.indirect_material_id} g={g} online={online} onMelden={setMelden} />
            ))}</ul>
          </section>
        )}
      </div>

      {melden && (
        <MeldenDialog gegenstand={melden} onAbbrechen={() => setMelden(null)}
          onGemeldet={() => void fertig('Gemeldet. Das Büro schaut es sich an.')} />
      )}
    </div>
  )
}
