// Abwesenheit erfassen (für eine Person) oder ändern — Büro, Befund
// Abwesenheitsmanagement 2026-12-13 (Paket 2). Eine erfasste Absenz gilt sofort.
import { useEffect, useState } from 'react'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { getAdminStaff, type StaffMember } from '../../api/admin'
import type { Absence, AbsenzFelder } from '../../api/admin'
import { ABSENZ_ARTEN, OHNE_BEMERKUNG, TEILWEISE_ERLAUBT } from '../../shared/absenzArten'
import { HalberTagWahl } from '../../shared/HalberTagWahl'
import { halberTagFuer } from '../../shared/halberTag'
import { todayISO } from '../utils/format'

interface Props {
  /** Bestehende Absenz = ändern; fehlt = neu erfassen. */
  absenz?: Absence
  busy: boolean
  onSpeichern: (staffId: string | null, felder: AbsenzFelder) => void
  onAbbrechen: () => void
}

export function AbsenzDialog({ absenz, busy, onSpeichern, onAbbrechen }: Props) {
  const [staff, setStaff] = useState<StaffMember[]>([])
  const [staffId, setStaffId] = useState('')
  const [art, setArt] = useState(absenz?.absence_type ?? 'sick')
  const [von, setVon] = useState(absenz?.start_date ?? todayISO())
  const [bis, setBis] = useState(absenz?.end_date ?? todayISO())
  const [halb, setHalb] = useState<'am' | 'pm' | undefined>(absenz?.half_day ?? undefined)
  const [bemerkung, setBemerkung] = useState(absenz?.note ?? '')
  // Teil-Arbeitsunfähigkeit (Paket 3): leer = 100 %.
  const [prozent, setProzent] = useState(absenz?.anteil_prozent ? String(absenz.anteil_prozent) : '')
  const [beleg, setBeleg] = useState(!!absenz?.beleg_vorhanden)

  useEffect(() => {
    if (absenz) return
    getAdminStaff().then(setStaff).catch(() => setStaff([]))
  }, [absenz])

  const teilweise = TEILWEISE_ERLAUBT.has(art) && !halberTagFuer(von, bis, halb)
  const anteil = teilweise && prozent ? Number(prozent) : null
  const fehler = !von || !bis ? 'Von und Bis angeben.' : bis < von ? 'Bis liegt vor Von.'
    : anteil !== null && !(anteil >= 1 && anteil <= 99) ? 'Arbeitsunfähigkeit zwischen 1 und 99 % — leer lassen für ganz.' : null
  const ok = !fehler && (absenz ? true : !!staffId)

  function speichern() {
    onSpeichern(absenz ? null : staffId, {
      absence_type: art,
      date_start: von,
      date_end: bis,
      half_day: halberTagFuer(von, bis, halb) ?? null,
      comment: OHNE_BEMERKUNG.has(art) ? '' : bemerkung,
      anteil_prozent: anteil,
      beleg_vorhanden: beleg,
    })
  }

  return (
    <ConfirmDialog
      title={absenz ? `Absenz ändern — ${absenz.staff_name}` : 'Abwesenheit erfassen'}
      message={absenz ? 'Zeitraum oder Art anpassen. Der Status bleibt.' : 'Gilt sofort, ohne Freigabe — z. B. Krankmeldung per Telefon oder Militär.'}
      warning={fehler ?? undefined}
      confirmLabel="Speichern"
      busy={busy}
      busyLabel="Speichern…"
      confirmDisabled={!ok}
      variant="primary"
      onConfirm={speichern}
      onCancel={onAbbrechen}
    >
      <div style={{ display: 'grid', gap: 10 }}>
        {!absenz && (
          <label className="admin-form-group"><span className="admin-form-label">Mitarbeiter</span>
            <select className="admin-form-select" value={staffId} onChange={e => setStaffId(e.target.value)}>
              <option value="">— wählen —</option>
              {staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
        )}
        <label className="admin-form-group"><span className="admin-form-label">Art</span>
          <select className="admin-form-select" value={art} onChange={e => setArt(e.target.value)}>
            {ABSENZ_ARTEN.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
          </select>
        </label>
        <label className="admin-form-group"><span className="admin-form-label">Von</span>
          <input className="admin-form-input" type="date" value={von} onChange={e => setVon(e.target.value)} />
        </label>
        <label className="admin-form-group"><span className="admin-form-label">Bis</span>
          <input className="admin-form-input" type="date" value={bis} onChange={e => setBis(e.target.value)} />
        </label>
        {von && von === bis && (
          <label className="admin-form-group"><span className="admin-form-label">Dauer</span>
            <HalberTagWahl className="admin-form-select" value={halb} onChange={setHalb} />
          </label>
        )}
        {teilweise && (
          <label className="admin-form-group"><span className="admin-form-label">Arbeitsunfähig in % (leer = ganz)</span>
            <input className="admin-form-input" type="number" min={1} max={99} value={prozent}
              onChange={e => setProzent(e.target.value)} />
          </label>
        )}
        <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input type="checkbox" checked={beleg} onChange={e => setBeleg(e.target.checked)} />
          Beleg liegt vor (Arztzeugnis, Marschbefehl, Unfallmeldung …)
        </label>
        {!OHNE_BEMERKUNG.has(art) && (
          <label className="admin-form-group"><span className="admin-form-label">Bemerkung</span>
            <input className="admin-form-input" type="text" value={bemerkung} placeholder="Optional"
              onChange={e => setBemerkung(e.target.value)} />
          </label>
        )}
      </div>
    </ConfirmDialog>
  )
}
