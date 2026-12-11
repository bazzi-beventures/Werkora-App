// Operativ → «Betriebsmaterial» (WF-59, Spec §14.2): die Vorgänge mit Personen — Übergaben,
// Meldungen, Inventur, Termine —, je mit der Zahl des Offenen. Die Pflege von Werkzeug und
// Fahrzeugen liegt unter Stammdaten → «Material / Lager»; Termine und Meldungen springen
// dorthin. Nachgeladen aus AdminApp, nur mit Lager-Modul und Beta-Flag.
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { getImUebersicht } from '../../api/admin/indirectMaterials'
import type { ImInventur } from '../../api/admin/indirectMaterialInventuren'
import { getUebergabe } from '../../api/admin/indirectMaterialUebergaben'
import type { ImUebergabe } from '../../api/admin/indirectMaterialUebergaben'
import { BetaBadge } from '../../shared/BetaBadge'
import { queryClient } from '../../shared/queryClient'
import { useTabStrip } from '../hooks/useTabStrip'
import { todayISO } from '../utils/format'
import { InventurDialog } from './InventurDialog'
import { InventurenListe, TermineListe } from './InventurenListe'
import { InventurStartDialog } from './InventurStartDialog'
import { MeldungenListe } from './MeldungenListe'
import { UebergabeDialog } from './UebergabeDialog'
import { UebergabeNeuDialog } from './UebergabeNeuDialog'
import type { UebergabeStart } from './UebergabeNeuDialog'
import { UebergabenListe } from './UebergabenListe'
import { UEBERSICHT_KEY, fahrzeugName } from './imModell'
import { VORGANG_REITER, parseVorgangSprung } from './imSprung'
import type { VorgangReiter } from './imSprung'
import './indirectMaterials.css'

const REITER_TEXT: Record<VorgangReiter, string> = {
  uebergaben: 'Übergaben', meldungen: 'Meldungen', inventuren: 'Inventur', termine: 'Termine',
}

type Offen =
  | { art: 'uebergabe-neu'; start: UebergabeStart }
  | { art: 'uebergabe'; v: ImUebergabe }
  | { art: 'inventur-start' }
  | { art: 'inventur'; c: Pick<ImInventur, 'id' | 'ort_name'> }
  | null

function Anzahl({ n }: { n: number }) {
  return n > 0 ? <span className="im-anzahl" aria-label={`${n} offen`}>{n}</span> : null
}

export default function BetriebsmaterialScreen({ sprung, onConsumed, onStammsatz }: {
  /** Direktsprung (siehe `parseVorgangSprung`), etwa `meldungen` aus der Kachel. */
  sprung?: string
  onConsumed?: () => void
  /** Sprung nach «Material / Lager» (`fahrzeuge:<id>`, `werkzeug:<id>`). */
  onStammsatz: (ziel: string) => void
}) {
  const start = parseVorgangSprung(sprung ?? '')
  const [reiter, setReiter] = useState<VorgangReiter>(start.reiter)
  const [fahrzeugFilter, setFahrzeugFilter] = useState(start.fahrzeugId)
  const [offen, setOffen] = useState<Offen>(null)
  const [fehler, setFehler] = useState('')
  const tabsRef = useTabStrip(reiter)
  const { data, isLoading, isError, error } = useQuery({ queryKey: UEBERSICHT_KEY, queryFn: getImUebersicht }, queryClient)

  // Ein neuer Sprung (Kachel, Link am Fahrzeug) bei schon offenem Screen.
  useEffect(() => {
    if (sprung === undefined) return
    const z = parseVorgangSprung(sprung)
    setReiter(z.reiter)
    setFahrzeugFilter(z.fahrzeugId)
    onConsumed?.()
  }, [sprung, onConsumed])

  async function oeffneVorgang(id: string) {
    setFehler('')
    try {
      setOffen({ art: 'uebergabe', v: await getUebergabe(id) })
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Der Vorgang konnte nicht geladen werden.')
    }
  }

  if (isLoading) return <div className="admin-loading"><div className="admin-spinner" /> Laden…</div>
  if (isError || !data) {
    return <div className="admin-form-error">{error instanceof Error ? error.message : 'Betriebsmaterial konnte nicht geladen werden.'}</div>
  }
  const zahl: Record<VorgangReiter, number> = {
    uebergaben: data.offene_uebergaben, meldungen: data.offene_meldungen,
    inventuren: data.offene_inventuren, termine: data.termine.length,
  }
  const fz = fahrzeugFilter ? data.fahrzeuge.find(f => f.id === fahrzeugFilter) : undefined
  const zu = () => setOffen(null)

  const offenGesamt = zahl.uebergaben + zahl.meldungen + zahl.inventuren + zahl.termine
  const knoepfe = reiter === 'uebergaben' ? (
    <div className="im-knoepfe">
      <button type="button" className="admin-btn admin-btn-secondary"
        onClick={() => setOffen({ art: 'uebergabe-neu', start: { art: 'ruecknahme', vehicleId: fz?.id } })}>Zurücknehmen…</button>
      <button type="button" className="admin-btn admin-btn-primary"
        onClick={() => setOffen({ art: 'uebergabe-neu', start: { art: 'uebergabe', vehicleId: fz && !fz.staff_id ? fz.id : undefined } })}>
        Übergeben…
      </button>
    </div>
  ) : reiter === 'inventuren' ? (
    <button type="button" className="admin-btn admin-btn-primary" onClick={() => setOffen({ art: 'inventur-start' })}>Inventur starten…</button>
  ) : null

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <div className="admin-page-title">Betriebsmaterial <BetaBadge /></div>
          <div className="admin-page-subtitle">
            {offenGesamt === 0 ? 'Nichts offen' : `${offenGesamt} offen`} · Werkzeug und Fahrzeuge pflegst du unter Material / Lager
          </div>
        </div>
        {knoepfe}
      </div>
      <div className="kpi-admin-tabs" ref={tabsRef}>
        {VORGANG_REITER.map(r => (
          <button key={r} className={`kpi-admin-tab${reiter === r ? ' active' : ''}`} onClick={() => setReiter(r)}>
            {REITER_TEXT[r]}<Anzahl n={zahl[r]} />
          </button>
        ))}
      </div>
      {fehler && <div className="admin-form-error">{fehler}</div>}

      {reiter === 'uebergaben' && (
        <UebergabenListe key={fahrzeugFilter ?? 'alle'} onOeffnen={v => setOffen({ art: 'uebergabe', v })}
          fahrzeug={fz ? { id: fz.id, name: fahrzeugName(fz) } : undefined}
          onFahrzeugWeg={() => setFahrzeugFilter(undefined)} />
      )}
      {reiter === 'meldungen' && (
        <MeldungenListe uebersicht={data} onVorgang={id => void oeffneVorgang(id)}
          onStammsatz={m => onStammsatz(m.vehicle_id ? `fahrzeuge:${m.vehicle_id}` : `werkzeug:${m.indirect_material_id}`)} />
      )}
      {reiter === 'inventuren' && <InventurenListe onOeffnen={c => setOffen({ art: 'inventur', c })} />}
      {reiter === 'termine' && (
        <TermineListe termine={data.termine} heute={todayISO()}
          onFahrzeug={id => onStammsatz(`fahrzeuge:${id}`)} onWerkzeug={id => onStammsatz(`werkzeug:${id}`)} />
      )}

      {offen?.art === 'uebergabe-neu' && (
        <UebergabeNeuDialog start={offen.start} uebersicht={data} onClose={zu}
          onAngelegt={v => setOffen({ art: 'uebergabe', v })} />
      )}
      {offen?.art === 'uebergabe' && (
        <UebergabeDialog key={offen.v.id} vorgang={offen.v} onClose={zu}
          onMeldungen={() => { setOffen(null); setReiter('meldungen') }} />
      )}
      {offen?.art === 'inventur-start' && (
        <InventurStartDialog uebersicht={data} onClose={zu}
          onGestartet={d => setOffen({ art: 'inventur', c: d.inventur })} />
      )}
      {offen?.art === 'inventur' && <InventurDialog key={offen.c.id} inventur={offen.c} onClose={zu} />}
    </div>
  )
}
