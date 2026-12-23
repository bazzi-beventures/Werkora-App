// «Fehlt etwas?» im Admin (docs/specs/fehlt-meldung.md §7): Knopf mit Zahl oben rechts und
// die Karte, die aufpoppt. Sie sperrt nichts und nimmt keinen Fokus (E5): mitten im Tippen
// einer Offerte darf keine Eingabe in ihr landen. «Später» blendet nur die gezeigten
// Meldungen aus; eine neue öffnet sie wieder, ebenso der nächste Start (E6).
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { UserInfo } from '../../api/auth'
import { erledigeFehltMeldung, getOffeneFehltMeldungen, MAX_FEHLT_ZEICHEN, type FehltMeldung } from '../../api/fehltMeldungen'
import { hasModule } from '../../api/modules'
import { queryClient } from '../../shared/queryClient'
import { istVorgesetzt } from '../../shared/roles'
import { useTaktLaeuft } from '../operative/einsatzTakt'
import type { AdminScreen } from '../useAdminNav'
import './fehltMeldungen.css'

const KEY = ['fehlt-meldungen', 'offene'] as const
const TAKT_MS = 120_000

interface Props {
  user: UserInfo
  onNav: (screen: AdminScreen, detailId?: string) => void
}

function zeit(iso: string): string {
  return new Date(iso).toLocaleString('de-CH', {
    day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich',
  })
}

function Meldung({ m, onProjekt }: { m: FehltMeldung; onProjekt: (id: string) => void }) {
  const [antwort, setAntwort] = useState('')
  const [busy, setBusy] = useState(false)
  const [fehler, setFehler] = useState('')

  async function erledigen() {
    setBusy(true)
    setFehler('')
    try {
      await erledigeFehltMeldung(m.id, antwort.trim())
      queryClient.setQueryData<FehltMeldung[]>(KEY, alt => alt?.filter(x => x.id !== m.id))
    } catch (e) {
      // Auch «schon erledigt» (409): das Nachladen nimmt die Meldung dann weg.
      setFehler(e instanceof Error && e.message ? e.message : 'Das hat nicht geklappt.')
      void queryClient.invalidateQueries({ queryKey: KEY })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="fehlt-pop-meldung" onSubmit={e => { e.preventDefault(); void erledigen() }}>
      <div className="fehlt-pop-kopf"><strong>{m.created_by_name}</strong><span>{zeit(m.created_at)}</span></div>
      <div className="fehlt-pop-text">{m.text}</div>
      {m.projekt && m.project_id && (
        <button type="button" className="fehlt-pop-link" onClick={() => onProjekt(m.project_id!)}>{m.projekt}</button>
      )}
      <div className="fehlt-pop-reihe">
        <input className="admin-form-input" value={antwort} maxLength={MAX_FEHLT_ZEICHEN} aria-label={`Antwort an ${m.created_by_name}`}
          placeholder="Antwort (freiwillig)" onChange={e => setAntwort(e.target.value)} />
        <button type="submit" className="admin-btn admin-btn-primary" disabled={busy}>Erledigt</button>
      </div>
      {fehler && <div className="fehlt-pop-fehler" role="alert">{fehler}</div>}
    </form>
  )
}

export function FehltMeldungen({ user, onNav }: Props) {
  const an = hasModule(user, 'fehlt_meldung') && istVorgesetzt(user.role)
  const laeuft = useTaktLaeuft()
  const { data } = useQuery({
    queryKey: KEY, queryFn: getOffeneFehltMeldungen, enabled: an && laeuft,
    refetchInterval: TAKT_MS, refetchIntervalInBackground: false,
  }, queryClient)
  const [spaeter, setSpaeter] = useState<ReadonlySet<string>>(new Set())

  if (!an || !data?.length) return null
  const offen = data.some(m => !spaeter.has(m.id))
  const schliessen = () => setSpaeter(new Set(data.map(m => m.id)))
  const springe = (screen: AdminScreen, id?: string) => { schliessen(); onNav(screen, id) }

  return (
    <>
      <button type="button" className="fehlt-pop-knopf" aria-expanded={offen}
        title="Fehlt etwas? Meldungen der Monteure" aria-label={`Fehlt etwas? ${data.length} offen`}
        onClick={() => (offen ? schliessen() : setSpaeter(new Set()))}>
        Fehlt etwas? <span className="fehlt-pop-zahl">{data.length}</span>
      </button>
      {offen && (
        <section className="fehlt-pop" role="region" aria-label="Fehlt etwas?">
          <div className="fehlt-pop-titel" role="status">
            {data.length === 1 ? 'Es fehlt etwas' : `${data.length} Meldungen: es fehlt etwas`}
          </div>
          <div className="fehlt-pop-liste">
            {data.map(m => <Meldung key={m.id} m={m} onProjekt={id => springe('projects', id)} />)}
          </div>
          <div className="fehlt-pop-fuss">
            <button type="button" className="admin-btn admin-btn-secondary" onClick={() => springe('materials')}>Material öffnen</button>
            <button type="button" className="admin-btn admin-btn-secondary" onClick={schliessen}>Später</button>
          </div>
        </section>
      )}
    </>
  )
}
