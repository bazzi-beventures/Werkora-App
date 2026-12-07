import type { ReactNode } from 'react'
import { IconAddressBook, IconChat, IconFolder, IconKey, IconMail, IconTasks } from '../AdminIcons'
import './faehigkeiten.css'

/**
 * Reiter «Was er kann» — kurze, bildhafte Übersicht über den KI-Assistenten
 * (buero-assistent-chat.md, assistent-datenpflege.md). Jede Beispielfrage springt in
 * den Chat und steht dort zum Ergänzen bereit; die Datenpflege-Kacheln führen in
 * ihren Reiter.
 */

interface Faehigkeit {
  icon: ReactNode
  titel: string
  text: string
  beispiele: string[]
  pflege?: boolean
}

const FAEHIGKEITEN: Faehigkeit[] = [
  {
    icon: <IconMail />,
    titel: 'Mails beantworten',
    text: 'Liest die Mail aus dem Eingang oder eine eingefügte Mail, sucht die passenden Projekte und schreibt einen Antwort-Entwurf zum Kopieren.',
    beispiele: ['Ich möchte auf die letzte Mail von … antworten:'],
  },
  {
    icon: <IconFolder />,
    titel: 'Projekte nachschlagen',
    text: 'Sagt, was bei einem Projekt offen ist: Termine, Offerten, Rechnungen, letzte Notizen — mit Sprung in die Maske.',
    beispiele: ['Was ist bei Projekt … noch offen?'],
  },
  {
    icon: <IconChat />,
    titel: 'Kunden im Blick',
    text: 'Fasst zusammen, was ein Kunde zuletzt geschrieben hat und was mit ihm läuft.',
    beispiele: ['Was hat Kunde … zuletzt geschrieben?'],
  },
  {
    icon: <IconAddressBook />,
    titel: 'Doppelte Kunden zusammenführen',
    text: 'Findet Kunden, die mehrfach erfasst sind (gleiche E-Mail, Telefon, Adresse). Du wählst, wer bleibt; Projekte, Offerten und Notizen kommen mit.',
    beispiele: ['Gibt es doppelte Kunden?'],
    pflege: true,
  },
  {
    icon: <IconFolder />,
    titel: 'Doppelte Projekte zusammenführen',
    text: 'Findet Projekte, die zweimal angelegt sind. Du wählst das Hauptprojekt; Fotos, Kommentare, Termine und Rapporte ziehen hinein.',
    beispiele: ['Gibt es doppelt angelegte Projekte?'],
    pflege: true,
  },
  {
    icon: <IconTasks />,
    titel: 'Veraltetes aufräumen',
    text: 'Findet Projekte, die fertig, aber noch offen sind, alte Offerten-Entwürfe und Kunden ohne alles — und schlägt je Fall abschliessen oder archivieren vor.',
    beispiele: ['Was ist veraltet?'],
    pflege: true,
  },
]

const SCHRITTE = [
  { titel: 'Fragen', text: 'In eigenen Worten, wie einer Kollegin im Büro.' },
  { titel: 'Prüfen', text: 'Fundstellen anklicken: jede Aussage hat ihre Quelle.' },
  { titel: 'Übernehmen', text: 'Entwurf kopieren oder Änderung bestätigen.' },
]

const GARANTIEN = [
  'Sendet keine Mails — du kopierst und sendest selbst.',
  'Ändert Daten nur nach deinem Klick, mit Vorschau.',
  'Löscht nichts; jede Änderung ist 90 Tage rückgängig zu machen.',
]

interface Props {
  /** Beispielfrage in den Chat übernehmen. */
  onFrage: (text: string) => void
  onPflege: () => void
}

export default function FaehigkeitenTab({ onFrage, onPflege }: Props) {
  return (
    <div className="fk-tab">
      <p className="fk-intro">
        Der KI-Assistent sucht in Mails und in Werkora, fasst zusammen und schlägt vor. Was er findet, belegt er mit Links.
      </p>

      <div className="fk-raster">
        {FAEHIGKEITEN.map(f => (
          <section key={f.titel} className="fk-karte">
            <div className="fk-icon" aria-hidden="true">{f.icon}</div>
            <h3>{f.titel}</h3>
            <p>{f.text}</p>
            <div className="fk-beispiele">
              {f.beispiele.map(b => (
                <button key={b} type="button" className="fk-beispiel" onClick={() => onFrage(b)}>«{b}»</button>
              ))}
              {f.pflege && <button type="button" className="as-link" onClick={onPflege}>Liste ansehen</button>}
            </div>
          </section>
        ))}
      </div>

      <div className="fk-unten">
        <section className="fk-block">
          <h3>So geht es</h3>
          <ol className="fk-schritte">
            {SCHRITTE.map((s, i) => (
              <li key={s.titel}>
                <span className="fk-nummer" aria-hidden="true">{i + 1}</span>
                <div><strong>{s.titel}</strong><div className="as-muted">{s.text}</div></div>
              </li>
            ))}
          </ol>
        </section>
        <section className="fk-block">
          <h3><span className="fk-icon-klein" aria-hidden="true"><IconKey /></span>Sicher</h3>
          <ul className="fk-garantien">
            {GARANTIEN.map(g => <li key={g}>{g}</li>)}
          </ul>
        </section>
      </div>
    </div>
  )
}
