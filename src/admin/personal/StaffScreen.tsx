import { useEffect, useState } from 'react'
import { getAdminStaff, StaffMember } from '../../api/admin'
import { AustrittDialog } from './AustrittDialog'
import { AusgetreteneListe } from './AusgetreteneListe'
import StaffDetailScreen from './StaffDetailScreen'
import NewPersonScreen from './NewPersonScreen'
import { AdminCardList } from '../components/AdminCardList'
import { useIsMobile } from '../useIsMobile'
import { SkillMatrixPanel } from './SkillMatrixPanel'

// Reiter des Screens «Mitarbeiter». Die Skill-Matrix war bis 2026-12 ein eigener
// Punkt unter «Stammdaten» (davor «Personal»); als Reiter steht sie dort, wo man die
// Leute ohnehin pflegt. Jeder Reiter ist eine eigene Route — `staff` bzw.
// `staff-roles` —, damit Zurück-Knopf, Hilfe-Sprünge und die in Wünschen und
// Support-Meldungen gespeicherten Routen weiter stimmen.
export type StaffTab = 'liste' | 'skills'

interface Props {
  // Rolle des eingeloggten Benutzers — begrenzt in der Anlage-Maske die
  // vergebbaren Berechtigungen (Spiegel der Backend-Matrix, siehe userRoles.ts).
  actingRole: string
  // Feature `filialen`: Auswahl «Filiale» im Personalstamm (docs/specs/ferienplanung.md §10.3)
  filialen?: boolean
  // Feature `personalordner` (WW-106) — gereicht an das Mitarbeiter-Formular.
  personalordner?: boolean
  // Reiter «Skill-Matrix» — nur Geschäftsführung/Verwaltung (Gate auch in AdminApp).
  skillMatrix?: boolean
  tab?: StaffTab
  onTab?: (tab: StaffTab) => void
  // Indirect Materials (Lager + Beta-Flag): Link zum Fahrzeug/Werkzeug der Person (E8a).
  onIndirectMaterials?: (ziel: string) => void
}

export default function StaffScreen({ actingRole, filialen = false, personalordner = false, skillMatrix = false, tab = 'liste', onTab, onIndirectMaterials }: Props) {
  const isMobile = useIsMobile()
  const [staff, setStaff] = useState<StaffMember[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<StaffMember | null>(null)
  const [showNew, setShowNew] = useState(false)
  // Austritt statt Anonymisieren (docs/specs/mitarbeiter-austritt.md).
  const [austritt, setAustritt] = useState<StaffMember | null>(null)
  const [zeigeAusgetretene, setZeigeAusgetretene] = useState(false)

  async function load() {
    setLoading(true)
    try {
      setStaff(await getAdminStaff())
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const filtered = staff.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    (s.funktion || '').toLowerCase().includes(search.toLowerCase()) ||
    (s.email || '').toLowerCase().includes(search.toLowerCase())
  )

  // Anlegen führt über dieselbe Maske wie in der Benutzerverwaltung: Ein neuer
  // Mitarbeiter braucht in aller Regel auch ein Login, und die getrennte Anlage
  // war genau der Schritt, den man vergisst. `origin="staff"` setzt die
  // Login-Frage nur anders vor — abwählbar bleibt sie.
  if (showNew) {
    return (
      <NewPersonScreen
        actingRole={actingRole}
        origin="staff"
        onClose={() => setShowNew(false)}
        onSaved={() => { setShowNew(false); load() }}
      />
    )
  }

  if (selected) {
    return (
      <StaffDetailScreen
        member={selected}
        actingRole={actingRole}
        filialen={filialen}
        personalordner={personalordner}
        onIndirectMaterials={onIndirectMaterials}
        onClose={() => setSelected(null)}
        onSaved={() => { setSelected(null); load() }}
      />
    )
  }

  const reiter = skillMatrix && (
    <div className="kpi-admin-tabs" role="tablist" style={{ marginBottom: 20 }}>
      <button type="button" role="tab" aria-selected={tab === 'liste'}
        className={`kpi-admin-tab${tab === 'liste' ? ' active' : ''}`} onClick={() => onTab?.('liste')}>
        Mitarbeiter
      </button>
      <button type="button" role="tab" aria-selected={tab === 'skills'}
        className={`kpi-admin-tab${tab === 'skills' ? ' active' : ''}`} onClick={() => onTab?.('skills')}>
        Skill-Matrix
      </button>
    </div>
  )

  if (skillMatrix && tab === 'skills') {
    return (
      <div className="admin-page">
        {reiter}
        <SkillMatrixPanel />
      </div>
    )
  }

  return (
    <div className="admin-page">
      {reiter}
      <div className="admin-page-header">
        <div>
          <div className="admin-page-title">Mitarbeiter</div>
          <div className="admin-page-subtitle">{staff.length} Einträge</div>
        </div>
        <button className="admin-btn admin-btn-primary" onClick={() => setShowNew(true)}>
          <svg viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 3a1 1 0 0 1 1 1v5h5a1 1 0 1 1 0 2h-5v5a1 1 0 1 1-2 0v-5H4a1 1 0 1 1 0-2h5V4a1 1 0 0 1 1-1z" clipRule="evenodd"/></svg>
          Neue Person
        </button>
      </div>

      <div className="admin-table-wrap">
        <div className="admin-filter-bar">
          <input
            className="admin-search"
            placeholder="Name, Funktion oder E-Mail suchen…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5, whiteSpace: 'nowrap' }}>
            <input
              type="checkbox"
              checked={zeigeAusgetretene}
              onChange={e => setZeigeAusgetretene(e.target.checked)}
            />
            Ausgetretene anzeigen
          </label>
        </div>

        {loading ? (
          <div className="admin-loading"><div className="admin-spinner" /> Laden…</div>
        ) : isMobile ? (
          <AdminCardList
            items={filtered}
            keyFor={s => String(s.id)}
            onItemClick={s => setSelected(s)}
            empty="Keine Mitarbeiter gefunden."
            renderCard={s => (
              <>
                <div className="admin-card-head">
                  <span className="admin-card-title">{s.name}</span>
                  {s.role
                    ? <span className={`admin-badge ${s.role === 'admin' ? 'admin-badge-admin' : 'admin-badge-active'}`}>{s.role}</span>
                    : <span className="admin-badge admin-badge-draft">—</span>}
                </div>
                <div className="admin-card-meta">
                  {[s.kuerzel, s.funktion, s.email].filter(Boolean).join(' · ') || '—'}
                </div>
                <div className="admin-card-actions">
                  <button
                    className="admin-btn admin-btn-secondary admin-btn-sm"
                    onClick={e => { e.stopPropagation(); setAustritt(s) }}
                  >
                    Austritt erfassen
                  </button>
                </div>
              </>
            )}
          />
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Kürzel</th>
                <th>Funktion</th>
                <th>E-Mail</th>
                <th>Rolle</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={6} className="admin-table-empty">Keine Mitarbeiter gefunden.</td></tr>
              ) : filtered.map(s => (
                <tr key={s.id} onClick={() => setSelected(s)}>
                  <td className="primary">{s.name}</td>
                  <td className="secondary">{s.kuerzel || '—'}</td>
                  <td>{s.funktion || '—'}</td>
                  <td className="secondary">{s.email || '—'}</td>
                  <td>
                    {s.role
                      ? <span className={`admin-badge ${s.role === 'admin' ? 'admin-badge-admin' : 'admin-badge-active'}`}>{s.role}</span>
                      : <span className="admin-badge admin-badge-draft">—</span>
                    }
                  </td>
                  <td>
                    <button
                      className="admin-btn-icon danger"
                      title="Austritt erfassen"
                      aria-label={`Austritt erfassen: ${s.name}`}
                      onClick={e => { e.stopPropagation(); setAustritt(s) }}
                    >
                      <svg viewBox="0 0 20 20" fill="currentColor" width="16" height="16"><path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd"/></svg>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {zeigeAusgetretene && <AusgetreteneListe suche={search} onReaktiviert={() => void load()} />}

      {austritt && (
        <AustrittDialog
          person={{ id: String(austritt.id), name: austritt.name }}
          onIndirectMaterials={onIndirectMaterials}
          onClose={() => setAustritt(null)}
          onDone={() => { setAustritt(null); void load() }}
        />
      )}
    </div>
  )
}
