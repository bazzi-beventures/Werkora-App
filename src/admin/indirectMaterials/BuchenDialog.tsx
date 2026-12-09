// Umbuchen, Zugang, Abbuchen und Ausscheiden — jede Änderung am Standort läuft über
// das Journal (Spec §5.4, E6). Die Regeln prüft der Server; hier nur, was die Eingabe
// offensichtlich unmöglich macht (Menge über dem Bestand am Ort).
import { useState } from 'react'
import { bucheWerkzeug, scheideWerkzeugAus } from '../../api/admin/indirectMaterials'
import type {
  ImAusscheideGrund, ImBuchung, ImBuchungsGrund, ImFahrzeug, ImPerson, ImStammsatz,
} from '../../api/admin/indirectMaterials'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { OrtSelect } from './ImFelder'
import { AUSSCHEIDE_GRUENDE, grundAutomatisch, leerZuNull, menge, ortAusWert, ortWert } from './imModell'

type Art = ImBuchung['art']
type Grund = ImBuchungsGrund

const ART_LABEL: Record<Art, string> = { umbuchung: 'Umbuchen', zugang: 'Zugang', abgang: 'Abbuchen' }

export function BuchenDialog({ stammsatz, fahrzeuge, personen, startVon, onClose, onGebucht }: {
  stammsatz: ImStammsatz
  fahrzeuge: ImFahrzeug[]
  personen: ImPerson[]
  /** Vorgewählter Ausgangsort (`ortWert`), etwa vom Fahrzeug aus. */
  startVon?: string
  onClose: () => void
  onGebucht: () => void
}) {
  const einzeln = stammsatz.fuehrung === 'einzeln'
  const orte = stammsatz.orte.map(o => ({ wert: ortWert(o.ort_art, o.ort_id), name: o.ort_name, menge: o.menge }))
  const [art, setArt] = useState<Art>(einzeln && orte.length === 0 ? 'zugang' : 'umbuchung')
  const [von, setVon] = useState(startVon && orte.some(o => o.wert === startVon) ? startVon : (orte[0]?.wert ?? 'magazin'))
  // Aus dem Magazin geht es meist auf ein Fahrzeug, von dort zurück ins Magazin.
  const erstesFahrzeug = fahrzeuge.find(f => f.is_active)
  const [nach, setNach] = useState(von === 'magazin' && erstesFahrzeug ? ortWert('fahrzeug', erstesFahrzeug.id) : 'magazin')
  const [anzahl, setAnzahl] = useState('1')
  const [grund, setGrund] = useState<Grund | null>(null)
  const [notiz, setNotiz] = useState('')
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState('')

  const amOrt = orte.find(o => o.wert === von)?.menge ?? 0
  const zahl = einzeln ? 1 : Number(anzahl.replace(',', '.'))
  const zuViel = art !== 'zugang' && zahl > amOrt
  const arten: Art[] = einzeln ? (orte.length ? ['umbuchung'] : ['zugang']) : ['umbuchung', 'zugang', 'abgang']
  const wirklicherGrund = grund ?? grundAutomatisch(art, nach)

  async function buchen() {
    setFehler('')
    if (!(zahl > 0)) { setFehler('Die Menge muss grösser als 0 sein.'); return }
    const v = ortAusWert(von)
    const n = ortAusWert(nach)
    setLaeuft(true)
    try {
      await bucheWerkzeug(stammsatz.id, {
        art, grund: wirklicherGrund, menge: zahl,
        von_art: art === 'zugang' ? null : v.art, von_id: art === 'zugang' ? null : v.id,
        nach_art: art === 'abgang' ? null : n.art, nach_id: art === 'abgang' ? null : n.id,
        notiz: leerZuNull(notiz),
      })
      onGebucht()
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Buchen fehlgeschlagen')
      setLaeuft(false)
    }
  }

  return (
    <ConfirmDialog
      title={`${stammsatz.bezeichnung}: ${ART_LABEL[art]}`}
      message={einzeln ? 'Das Stück wechselt den Ort. Der Verlauf hält fest, wer es wann wohin gebucht hat.' : 'Die Buchung landet im Verlauf.'}
      confirmLabel={ART_LABEL[art]}
      variant="primary"
      busy={laeuft}
      confirmDisabled={laeuft || zuViel || (art === 'umbuchung' && von === nach)}
      onConfirm={() => void buchen()}
      onCancel={onClose}
      maxWidth={520}
    >
      <div className="im-buchen">
        {fehler && <div className="admin-form-error">{fehler}</div>}
        {arten.length > 1 && (
          <div className="im-umschalter" role="group" aria-label="Buchungsart">
            {arten.map(a => (
              <button key={a} type="button" className={`im-umschalter-knopf${a === art ? ' aktiv' : ''}`}
                onClick={() => { setArt(a); setGrund(null) }}>{ART_LABEL[a]}</button>
            ))}
          </div>
        )}
        {art !== 'zugang' && (
          <div className="admin-form-group">
            <label className="admin-form-label">Von</label>
            <select className="admin-form-select" aria-label="Von" value={von} onChange={e => setVon(e.target.value)}>
              {orte.map(o => <option key={o.wert} value={o.wert}>{einzeln ? o.name : `${o.name} (${menge(o.menge)})`}</option>)}
            </select>
          </div>
        )}
        {art !== 'abgang' && (
          <div className="admin-form-group">
            <label className="admin-form-label">{art === 'zugang' ? 'Wohin' : 'Nach'}</label>
            <OrtSelect wert={nach} onChange={setNach} fahrzeuge={fahrzeuge} personen={personen}
              label="Nach" ohne={art === 'umbuchung' ? von : undefined} />
          </div>
        )}
        <div className="admin-form-row">
          {!einzeln && (
            <div className="admin-form-group">
              <label className="admin-form-label">Menge</label>
              <input className="admin-form-input" inputMode="decimal" value={anzahl} onChange={e => setAnzahl(e.target.value)} />
              {zuViel && <div className="admin-form-hint admin-form-hint-warn">Am Ort liegen nur {menge(amOrt)}.</div>}
            </div>
          )}
          {art !== 'zugang' && (
            <div className="admin-form-group">
              <label className="admin-form-label">Grund</label>
              <select className="admin-form-select" aria-label="Grund" value={wirklicherGrund} onChange={e => setGrund(e.target.value as Grund)}>
                {art === 'umbuchung' ? (
                  <>
                    <option value="zuteilung">Zuteilung</option>
                    <option value="rueckgabe">Rückgabe</option>
                    <option value="korrektur">Korrektur</option>
                  </>
                ) : (
                  <>
                    <option value="defekt">Defekt / verbraucht</option>
                    <option value="korrektur">Korrektur</option>
                  </>
                )}
              </select>
            </div>
          )}
        </div>
        <div className="admin-form-group">
          <label className="admin-form-label">Notiz</label>
          <input className="admin-form-input" value={notiz} maxLength={500} onChange={e => setNotiz(e.target.value)} />
        </div>
      </div>
    </ConfirmDialog>
  )
}

/** Verloren, gestohlen, entsorgt, verkauft: nimmt das Stück von jedem Ort und
 *  blendet es aus. Der Stammsatz bleibt für den Verlauf. */
export function AusscheidenDialog({ stammsatz, onClose, onFertig }: {
  stammsatz: ImStammsatz
  onClose: () => void
  onFertig: () => void
}) {
  const [grund, setGrund] = useState<ImAusscheideGrund>('entsorgt')
  const [notiz, setNotiz] = useState('')
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState('')

  async function ausscheiden() {
    setLaeuft(true)
    setFehler('')
    try {
      await scheideWerkzeugAus(stammsatz.id, grund, leerZuNull(notiz))
      onFertig()
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Ausscheiden fehlgeschlagen')
      setLaeuft(false)
    }
  }

  return (
    <ConfirmDialog
      title={`${stammsatz.bezeichnung} ausscheiden?`}
      message="Das Stück verschwindet aus jedem Fahrzeug und dem Magazin. Der Verlauf bleibt. Zurückholen geht nicht: ein wiedergefundenes Stück neu erfassen."
      confirmLabel="Ausscheiden"
      variant="danger"
      busy={laeuft}
      onConfirm={() => void ausscheiden()}
      onCancel={onClose}
      maxWidth={520}
    >
      <div className="im-buchen">
        {fehler && <div className="admin-form-error">{fehler}</div>}
        <div className="admin-form-group">
          <label className="admin-form-label">Grund</label>
          <select className="admin-form-select" aria-label="Grund" value={grund} onChange={e => setGrund(e.target.value as ImAusscheideGrund)}>
            {Object.entries(AUSSCHEIDE_GRUENDE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="admin-form-group">
          <label className="admin-form-label">Notiz</label>
          <input className="admin-form-input" value={notiz} maxLength={500} onChange={e => setNotiz(e.target.value)} />
        </div>
      </div>
    </ConfirmDialog>
  )
}
