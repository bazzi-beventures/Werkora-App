// Reiter «Indirect Materials» im Screen «Material / Lager» (WF-59,
// docs/specs/indirect-materials.md §6). Kein eigener Navigationseintrag (E15); im
// Reiter schaltet man zwischen den Ansichten um (E16): Werkzeug & Geräte, Fahrzeuge,
// Übergaben, Meldungen, Inventur (mit den erreichten Terminen). Was offen ist, steht als
// Zahl am Umschalter.
//
// Wird aus MaterialsScreen nachgeladen (lazy), damit der Reiter dort nur den Knopf
// und eine Zeile kostet.
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { getImUebersicht } from '../../api/admin/indirectMaterials'
import type { ImFahrzeug, ImStammsatz } from '../../api/admin/indirectMaterials'
import type { ImUebergabe } from '../../api/admin/indirectMaterialUebergaben'
import type { ImInventur } from '../../api/admin/indirectMaterialInventuren'
import { todayISO } from '../utils/format'
import { queryClient } from '../../shared/queryClient'
import { AusscheidenDialog, BuchenDialog } from './BuchenDialog'
import { FahrzeugDialog } from './FahrzeugDialog'
import { FahrzeugListe, WerkzeugListe } from './ImListen'
import { ImportDialog } from './ImportDialog'
import { InventurDialog } from './InventurDialog'
import { InventurenListe, TermineListe } from './InventurenListe'
import { InventurStartDialog } from './InventurStartDialog'
import { UebergabeDialog } from './UebergabeDialog'
import { UebergabeNeuDialog } from './UebergabeNeuDialog'
import type { UebergabeStart } from './UebergabeNeuDialog'
import { MeldungenListe } from './MeldungenListe'
import { UebergabenListe } from './UebergabenListe'
import { WerkzeugDialog } from './WerkzeugDialog'
import { IM_KEY, ortWert, parseImSprung } from './imModell'
import './indirectMaterials.css'

type Ansicht = 'werkzeug' | 'fahrzeuge' | 'uebergaben' | 'meldungen' | 'inventuren'

const ANSICHTEN: Record<Ansicht, string> = {
  werkzeug: 'Werkzeug & Geräte', fahrzeuge: 'Fahrzeuge', uebergaben: 'Übergaben', meldungen: 'Meldungen',
  inventuren: 'Inventur',
}

type Offen =
  | { art: 'werkzeug'; s: ImStammsatz | null }
  | { art: 'fahrzeug'; f: ImFahrzeug | null }
  | { art: 'buchen'; s: ImStammsatz; von?: string }
  | { art: 'ausscheiden'; s: ImStammsatz }
  | { art: 'import' }
  | { art: 'uebergabe-neu'; start: UebergabeStart }
  | { art: 'uebergabe'; v: ImUebergabe }
  | { art: 'inventur-start' }
  | { art: 'inventur'; c: Pick<ImInventur, 'id' | 'ort_name'> }
  | null

const UEBERSICHT_KEY = [...IM_KEY, 'uebersicht'] as const

function Anzahl({ n }: { n: number }) {
  return n > 0 ? <span className="im-anzahl" aria-label={`${n} offen`}>{n}</span> : null
}

export default function IndirectMaterialsPanel({ sprung, onConsumed }: {
  /** Rest des Direktsprungs nach `indirect:` (siehe `parseImSprung`). */
  sprung?: string
  onConsumed?: () => void
}) {
  const ziel = parseImSprung(sprung ?? '')
  const [ansicht, setAnsicht] = useState<Ansicht>(ziel.ansicht)
  // Beim Mount festhalten: der Sprung gilt als verbraucht, bevor die Liste geladen ist.
  const [startStandort] = useState(ziel.ansicht === 'werkzeug' ? ziel.standort : undefined)
  const [offen, setOffen] = useState<Offen>(null)
  const { data, isLoading, isError, error } = useQuery({ queryKey: UEBERSICHT_KEY, queryFn: getImUebersicht }, queryClient)

  // Direktsprung (Link beim Mitarbeiter, Phase 2): das Fahrzeug einmal öffnen, sobald
  // die Liste da ist; dann den Sprung als verbraucht melden.
  const sprungFahrzeug = ziel.ansicht === 'fahrzeuge' ? ziel.fahrzeugId : undefined
  useEffect(() => {
    if (sprung === undefined) return
    if (sprungFahrzeug) {
      if (!data) return
      const f = data.fahrzeuge.find(v => v.id === sprungFahrzeug)
      if (f) setOffen({ art: 'fahrzeug', f })
    }
    onConsumed?.()
  }, [sprung, sprungFahrzeug, data, onConsumed])

  const zu = () => setOffen(null)
  const nachBuchung = () => { setOffen(null); void queryClient.invalidateQueries({ queryKey: IM_KEY }) }

  if (isLoading) return <div className="admin-loading"><div className="admin-spinner" /> Laden…</div>
  if (isError || !data) {
    return <div className="admin-form-error">{error instanceof Error ? error.message : 'Indirect Materials konnten nicht geladen werden.'}</div>
  }

  return (
    <div className="im-panel">
      <div className="im-kopf">
        <div className="im-umschalter" role="tablist" aria-label="Ansicht">
          {(Object.keys(ANSICHTEN) as Ansicht[]).map(a => (
            <button key={a} type="button" role="tab" aria-selected={ansicht === a}
              className={`im-umschalter-knopf${ansicht === a ? ' aktiv' : ''}`} onClick={() => setAnsicht(a)}>
              {ANSICHTEN[a]}
              <Anzahl n={a === 'uebergaben' ? data.offene_uebergaben : a === 'meldungen' ? data.offene_meldungen
                : a === 'inventuren' ? data.offene_inventuren + data.termine.length : 0} />
            </button>
          ))}
        </div>
        <div className="im-knoepfe">
          {ansicht === 'werkzeug' && (
            <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setOffen({ art: 'import' })}>Import</button>
          )}
          {ansicht === 'meldungen' ? null : ansicht === 'inventuren' ? (
            <button type="button" className="admin-btn admin-btn-primary"
              onClick={() => setOffen({ art: 'inventur-start' })}>Inventur starten…</button>
          ) : ansicht === 'uebergaben' ? (
            <>
              <button type="button" className="admin-btn admin-btn-secondary"
                onClick={() => setOffen({ art: 'uebergabe-neu', start: { art: 'ruecknahme' } })}>Zurücknehmen…</button>
              <button type="button" className="admin-btn admin-btn-primary"
                onClick={() => setOffen({ art: 'uebergabe-neu', start: { art: 'uebergabe' } })}>Übergeben…</button>
            </>
          ) : (
            <button type="button" className="admin-btn admin-btn-primary"
              onClick={() => setOffen(ansicht === 'werkzeug' ? { art: 'werkzeug', s: null } : { art: 'fahrzeug', f: null })}>
              {ansicht === 'werkzeug' ? '+ Neues Werkzeug' : '+ Neues Fahrzeug'}
            </button>
          )}
        </div>
      </div>

      {ansicht === 'werkzeug' && (
        <WerkzeugListe uebersicht={data} startStandort={startStandort}
          onOeffnen={s => setOffen({ art: 'werkzeug', s })} />
      )}
      {ansicht === 'fahrzeuge' && <FahrzeugListe fahrzeuge={data.fahrzeuge} onOeffnen={f => setOffen({ art: 'fahrzeug', f })} />}
      {ansicht === 'uebergaben' && <UebergabenListe onOeffnen={v => setOffen({ art: 'uebergabe', v })} />}
      {ansicht === 'meldungen' && (
        <MeldungenListe onGegenstand={id => {
          const s = data.materialien.find(m => m.id === id)
          if (s) setOffen({ art: 'werkzeug', s })
        }} />
      )}

      {ansicht === 'inventuren' && (
        <>
          <TermineListe termine={data.termine} heute={todayISO()}
            onFahrzeug={id => { const f = data.fahrzeuge.find(v => v.id === id); if (f) setOffen({ art: 'fahrzeug', f }) }}
            onWerkzeug={id => { const s = data.materialien.find(m => m.id === id); if (s) setOffen({ art: 'werkzeug', s }) }} />
          <InventurenListe onOeffnen={c => setOffen({ art: 'inventur', c })} />
        </>
      )}

      {offen?.art === 'werkzeug' && (
        <WerkzeugDialog stammsatz={offen.s} uebersicht={data} onClose={zu}
          onBuchen={s => setOffen({ art: 'buchen', s })}
          onAusscheiden={s => setOffen({ art: 'ausscheiden', s })} />
      )}
      {offen?.art === 'fahrzeug' && (
        <FahrzeugDialog fahrzeug={offen.f} onClose={zu}
          onVorgang={start => setOffen({ art: 'uebergabe-neu', start })}
          onOeffneVorgang={v => setOffen({ art: 'uebergabe', v })}
          onUmbuchen={(zeile, vehicleId) => {
            const s = data.materialien.find(m => m.id === zeile.indirect_material_id)
            if (s) setOffen({ art: 'buchen', s, von: ortWert('fahrzeug', vehicleId) })
          }} />
      )}
      {offen?.art === 'buchen' && (
        <BuchenDialog stammsatz={offen.s} fahrzeuge={data.fahrzeuge} personen={data.personen}
          startVon={offen.von} onClose={zu} onGebucht={nachBuchung} />
      )}
      {offen?.art === 'ausscheiden' && (
        <AusscheidenDialog stammsatz={offen.s} onClose={zu} onFertig={nachBuchung} />
      )}
      {offen?.art === 'import' && <ImportDialog onClose={zu} />}
      {offen?.art === 'uebergabe-neu' && (
        <UebergabeNeuDialog start={offen.start} uebersicht={data} onClose={zu}
          onAngelegt={v => setOffen({ art: 'uebergabe', v })} />
      )}
      {offen?.art === 'uebergabe' && <UebergabeDialog key={offen.v.id} vorgang={offen.v} onClose={zu} />}
      {offen?.art === 'inventur-start' && (
        <InventurStartDialog uebersicht={data} onClose={zu}
          onGestartet={d => setOffen({ art: 'inventur', c: d.inventur })} />
      )}
      {offen?.art === 'inventur' && <InventurDialog key={offen.c.id} inventur={offen.c} onClose={zu} />}
    </div>
  )
}
