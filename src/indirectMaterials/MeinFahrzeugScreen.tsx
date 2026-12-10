// «Mein Fahrzeug» in der Monteur-App (Betriebsmaterial, docs/specs/indirect-materials.md §8, §14).
//
// Lesen: Fahrzeug mit Kennzeichen und Terminen, Liste an Bord, persönliches Werkzeug —
// ohne Anschaffungswerte. Bestätigen: offene Übergabe oder Rücknahme Zeile für Zeile, dann
// Unterschrift. Melden: je Zeile «Defekt» oder «Verloren», am Fahrzeug «Defekt»; «Meine
// Meldungen» zeigt den Stand. Inventur: eine zugeteilte Inventur ausfüllen und einreichen
// (§9). Ohne Netz zeigt der Screen den Stand aus dem Lesepaket mit `OfflineStandBadge`;
// Bestätigen, Melden, Ändern und Inventur sind dann gesperrt, nicht abgelehnt
// (docs/specs/offline-modus.md).
import { useState } from 'react'
import type { UserInfo } from '../api/auth'
import { erfasseMeineInventur } from '../api/indirectMaterialsMein'
import type { MeinGegenstand } from '../api/indirectMaterialsMein'
import { OfflineStandBadge } from '../shared/OfflineStandBadge'
import { useOnline } from '../shared/useOnline'
import { toDateStr } from '../admin/utils/calendarHelpers'
import { InventurZaehlen } from './InventurZaehlen'
import { MeldenDialog, type MeldenZiel } from './MeldenDialog'
import { MeineMeldungen } from './MeineMeldungen'
import {
  datum, faellig, fahrzeugName, gemeldetText, kachelTitel, meldungenVon, menge, nachMeldenText, nummern, termine,
} from './meinModell'
import { meinFahrzeugNeuLaden, useMeinFahrzeug } from './useMeinFahrzeug'
import { VorgangBestaetigen } from './VorgangBestaetigen'
import './meinFahrzeug.css'

/** Zur Meldung in der Karte «Meine Meldungen» scrollen. */
function zeige(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function Zeile({ g, online, onMelden }: { g: MeinGegenstand; online: boolean; onMelden: (g: MeinGegenstand) => void }) {
  const unter = [nummern(g), menge(g), g.naechste_pruefung_am && `Prüfung ${datum(g.naechste_pruefung_am)}`]
    .filter(Boolean).join(' · ')
  return (
    <li className="mein-zeile">
      {g.image_url ? <img className="mein-bild" src={g.image_url} alt="" /> : <div className="mein-bild" />}
      <div className="mein-zeile-text">
        <div>{g.bezeichnung}</div>
        {unter && <div className="mein-leise">{unter}</div>}
        {g.gemeldet && (g.meldung_id
          ? <button type="button" className="mein-gemeldet mein-link" onClick={() => zeige(`meldung-${g.meldung_id}`)}>{gemeldetText(g)} →</button>
          : <div className="mein-gemeldet">{gemeldetText(g)}</div>)}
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

// Offene Vorgänge stehen zuoberst: «Jetzt ansehen» im Hinweis-Dialog landet direkt dort.
export default function MeinFahrzeugScreen({ user, onBack }: { user: UserInfo; onBack: () => void }) {
  const { data, isPending, error } = useMeinFahrzeug(user)
  const online = useOnline()
  const [melden, setMelden] = useState<MeldenZiel | null>(null)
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
            <div className="home-greeting">Betriebsmaterial</div>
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

        {mein && <MeineMeldungen meldungen={meldungenVon(mein)} online={online}
          onAendern={m => setMelden({ art: 'aendern', m })} onFertig={text => void fertig(text)} />}

        {mein?.fahrzeuge.map(f => (
          <section key={f.id} className="mein-karte" aria-label={fahrzeugName(f)}>
            <div className="mein-karte-kopf">
              <strong>{fahrzeugName(f)}</strong>
              <button className="mein-melden" disabled={!online} onClick={() => setMelden({ art: 'fahrzeug', f })}
                title={online ? undefined : 'Melden geht nur mit Verbindung'} aria-label={`${fahrzeugName(f)} melden`}>
                Melden
              </button>
            </div>
            {f.marke_modell && <span className="mein-leise">{f.marke_modell}</span>}
            {termine(f).map(t => (
              <div key={t.label} className={faellig(t.iso, heute) ? 'mein-faellig' : 'mein-leise'}>
                {t.label}: {t.datum}{faellig(t.iso, heute) ? ' — fällig' : ''}
              </div>
            ))}
            <h4 className="mein-titel">An Bord</h4>
            {f.an_bord.length === 0
              ? <p className="mein-leise">Auf diesem Fahrzeug ist nichts erfasst.</p>
              : <ul className="mein-liste">{f.an_bord.map(g => (
                <Zeile key={g.indirect_material_id} g={g} online={online} onMelden={x => setMelden({ art: 'gegenstand', g: x })} />
              ))}</ul>}
          </section>
        ))}

        {mein && mein.persoenlich.length > 0 && (
          <section className="mein-karte" aria-label="Persönliches Werkzeug">
            <h4 className="mein-titel">Persönliches Werkzeug</h4>
            <ul className="mein-liste">{mein.persoenlich.map(g => (
              <Zeile key={g.indirect_material_id} g={g} online={online} onMelden={x => setMelden({ art: 'gegenstand', g: x })} />
            ))}</ul>
          </section>
        )}
      </div>

      {melden && (
        <MeldenDialog ziel={melden} onAbbrechen={() => setMelden(null)}
          onGemeldet={(art, geaendert) => void fertig(geaendert ? 'Geändert. Das Büro sieht die neue Fassung.' : nachMeldenText(art))} />
      )}
    </div>
  )
}
