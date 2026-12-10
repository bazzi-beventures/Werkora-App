// Betriebsmaterial unter Stammdaten → «Material / Lager» (WF-59, Spec §14.2): die Pflege,
// je ein Reiter «Werkzeug & Geräte» und «Fahrzeuge». Übergaben, Meldungen und Inventur
// liegen unter Operativ → «Betriebsmaterial» (BetriebsmaterialScreen); das Fahrzeug
// verlinkt dorthin.
//
// Wird aus MaterialsScreen nachgeladen (lazy), damit die Reiter dort nur die Knöpfe
// und eine Zeile kosten.
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { getImUebersicht } from '../../api/admin/indirectMaterials'
import type { ImFahrzeug, ImStammsatz } from '../../api/admin/indirectMaterials'
import { queryClient } from '../../shared/queryClient'
import { AusscheidenDialog, BuchenDialog } from './BuchenDialog'
import { FahrzeugDialog } from './FahrzeugDialog'
import { FahrzeugListe, WerkzeugListe } from './ImListen'
import { ImportDialog } from './ImportDialog'
import { WerkzeugDialog } from './WerkzeugDialog'
import { IM_KEY, UEBERSICHT_KEY, ortWert } from './imModell'
import { parseStammSprung } from './imSprung'
import './indirectMaterials.css'

type Offen =
  | { art: 'werkzeug'; s: ImStammsatz | null }
  | { art: 'fahrzeug'; f: ImFahrzeug | null }
  | { art: 'buchen'; s: ImStammsatz; von?: string }
  | { art: 'ausscheiden'; s: ImStammsatz }
  | { art: 'import' }
  | null

export default function StammdatenPanel({ ansicht, sprung, onConsumed, onVorgaenge }: {
  ansicht: 'werkzeug' | 'fahrzeuge'
  /** Direktsprung (siehe `parseStammSprung`), etwa `fahrzeuge:<id>`. */
  sprung?: string
  onConsumed?: () => void
  /** «Vorgänge zu diesem Fahrzeug →» (Operativ → Betriebsmaterial). */
  onVorgaenge: (vehicleId: string) => void
}) {
  const ziel = parseStammSprung(sprung ?? '')
  // Beim Mount festhalten: der Sprung gilt als verbraucht, bevor die Liste geladen ist.
  const [startStandort] = useState(ziel?.ansicht === 'werkzeug' ? ziel.standort : undefined)
  const [offen, setOffen] = useState<Offen>(null)
  const { data, isLoading, isError, error } = useQuery({ queryKey: UEBERSICHT_KEY, queryFn: getImUebersicht }, queryClient)

  // Direktsprung: den Stammsatz einmal öffnen, sobald die Liste da ist.
  const sprungId = ziel?.ansicht === 'fahrzeuge' ? ziel.fahrzeugId : ziel?.materialId
  useEffect(() => {
    if (sprung === undefined) return
    if (sprungId) {
      if (!data) return
      const f = data.fahrzeuge.find(v => v.id === sprungId)
      const s = data.materialien.find(m => m.id === sprungId)
      if (f) setOffen({ art: 'fahrzeug', f })
      else if (s) setOffen({ art: 'werkzeug', s })
    }
    onConsumed?.()
  }, [sprung, sprungId, data, onConsumed])

  const zu = () => setOffen(null)
  const nachBuchung = () => { setOffen(null); void queryClient.invalidateQueries({ queryKey: IM_KEY }) }

  if (isLoading) return <div className="admin-loading"><div className="admin-spinner" /> Laden…</div>
  if (isError || !data) {
    return <div className="admin-form-error">{error instanceof Error ? error.message : 'Betriebsmaterial konnte nicht geladen werden.'}</div>
  }

  return (
    <div className="im-panel">
      <div className="im-kopf">
        <div className="im-knoepfe">
          {ansicht === 'werkzeug' && (
            <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setOffen({ art: 'import' })}>Import</button>
          )}
          <button type="button" className="admin-btn admin-btn-primary"
            onClick={() => setOffen(ansicht === 'werkzeug' ? { art: 'werkzeug', s: null } : { art: 'fahrzeug', f: null })}>
            {ansicht === 'werkzeug' ? '+ Neues Werkzeug' : '+ Neues Fahrzeug'}
          </button>
        </div>
      </div>

      {ansicht === 'werkzeug'
        ? <WerkzeugListe uebersicht={data} startStandort={startStandort} onOeffnen={s => setOffen({ art: 'werkzeug', s })} />
        : <FahrzeugListe fahrzeuge={data.fahrzeuge} onOeffnen={f => setOffen({ art: 'fahrzeug', f })} />}

      {offen?.art === 'werkzeug' && (
        <WerkzeugDialog stammsatz={offen.s} uebersicht={data} onClose={zu}
          onBuchen={s => setOffen({ art: 'buchen', s })}
          onAusscheiden={s => setOffen({ art: 'ausscheiden', s })} />
      )}
      {offen?.art === 'fahrzeug' && (
        <FahrzeugDialog fahrzeug={offen.f} onClose={zu} onVorgaenge={onVorgaenge}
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
    </div>
  )
}
