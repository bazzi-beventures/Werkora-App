import { useEffect, useState } from 'react'
import { AdminScreen } from './useAdminNav'
import { logout } from '../api/auth'
import { ModuleName } from '../api/modules'
import { hasKpiAccess, isManagementRole, mayManagePersonal } from '../shared/roles'
import { BetaBadge } from '../shared/BetaBadge'
import {
  IconDashboard, IconUsers, IconCalendar, IconClock, IconDocument, IconBox,
  IconFolder, IconReceipt, IconCash, IconTag, IconKey, IconChart,
  IconLogout, IconAddressBook, IconSettings, IconAftersales, IconTasks, IconBulb, IconNews, IconHail, IconMail, IconChat, IconUpload, IconTruck,
} from './AdminIcons'
import { screenTitel } from './screenTitles'
import './sidebarRail.css'

interface Props {
  screen: AdminScreen
  onNav: (screen: AdminScreen) => void
  onLoggedOut: () => void
  onSwitchToUser: () => void
  displayName: string
  role: string
  tenantName: string
  enabledModules: string[]
  showTaskBoard?: boolean
  /** «Einstellungen»: Geschäftsleitung oder Recht «Arbeitszeiten verwalten». */
  showSettings?: boolean
  /** «Microsoft 365» (Beta-Feature `microsoft_verbindung`, microsoft-365-verbindung.md §9.2). */
  showMicrosoft?: boolean
  badges?: {
    corrections?: number
    absences?: number
    invoices?: number
    drafts?: number
    tasks?: number
    /** Wünsche & Roadmap: ungelesene Nachrichten plus offene Rückfragen. */
    wishes?: number
    /** Werkora News: ungelesene Ausgaben. */
    news?: number
    /** Lieferschein-Eingang: offene, noch keinem Projekt zugeordnete Lieferscheine. */
    deliveryNotes?: number
    /** Eingang: weitergeleitete Mails mit offenen Vorschlägen. */
    mailEingang?: number
    /** Lieferantenrechnungen: zu prüfen plus eigene zu visieren. */
    kreditoren?: number
    /** Betriebsmaterial: Pendenzen wie in der Kachel. Fehlt der Schlüssel, gibt es den
     *  Eintrag nicht (Lager-Modul und Beta-Flag `indirect_materials`). */
    betriebsmaterial?: number
  }
}

interface NavItemProps {
  label: string
  target: AdminScreen
  current: AdminScreen
  onNav: (s: AdminScreen) => void
  badge?: number
  icon: React.ReactNode
  /** «Beta»-Abzeichen am Einstieg (docs/specs/beta-tester.md §6.2). */
  beta?: boolean
  /** Weitere Screens, die als Reiter zu diesem Eintrag gehören (Mitarbeiter → Skill-Matrix). */
  also?: readonly AdminScreen[]
}

function NavItem({ label, target, current, onNav, badge, icon, beta, also }: NavItemProps) {
  const active = current === target || (also?.includes(current) ?? false)
  return (
    <button
      className={`admin-nav-item${active ? ' active' : ''}`}
      onClick={() => onNav(target)}
      title={label.replace(/\u00AD/g, '')}
    >
      {icon}
      <span>{label}{beta && <> <BetaBadge /></>}</span>
      {badge != null && badge > 0 && (
        <span className="admin-nav-badge danger">{badge}</span>
      )}
    </button>
  )
}

export default function AdminSidebar({ screen, onNav: navigiere, onLoggedOut, onSwitchToUser, displayName, role, tenantName, enabledModules, showTaskBoard, showSettings, showMicrosoft, badges }: Props) {
  // Schmale Leiste (≤1024 px, Tablet hoch): per Menü-Knopf mit Beschriftung
  // aufklappen — am Touchgerät gibt es keinen Tooltip (sidebarRail.css).
  const [offen, setOffen] = useState(false)
  const onNav = (s: AdminScreen) => { setOffen(false); navigiere(s) }
  useEffect(() => {
    if (!offen) return
    const beiTaste = (e: KeyboardEvent) => { if (e.key === 'Escape') setOffen(false) }
    window.addEventListener('keydown', beiTaste)
    return () => window.removeEventListener('keydown', beiTaste)
  }, [offen])
  const initials = displayName.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
  const isManagement = isManagementRole(role)
  const mayViewKpis = hasKpiAccess(role)
  // Personalthemen (Mitarbeiter, Absenzen, Korrekturen, HR, Benutzer): nicht für den Projektleiter.
  const personal = mayManagePersonal(role)
  const has = (m: ModuleName) => enabledModules.includes(m)

  async function handleLogout() {
    try { await logout() } catch { /* ignore */ }
    onLoggedOut()
  }

  return (
    <>
    <aside className={offen ? 'admin-sidebar admin-sidebar--offen' : 'admin-sidebar'}>
      <div className="admin-sidebar-header">
        {/* title: Fällt der Name auch über zwei Zeilen nicht ganz hinein, bleibt
            er wenigstens im Tooltip lesbar. */}
        <span className="admin-sidebar-tenant" title={tenantName || 'Admin'}>{tenantName || 'Admin'}</span>
        <button type="button" className="admin-rail-toggle" onClick={() => setOffen(o => !o)}
                aria-expanded={offen} aria-label={offen ? 'Menü schliessen' : 'Menü öffnen'}>
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            {offen ? <path d="M5 5l10 10M15 5L5 15" /> : <path d="M3 5h14M3 10h14M3 15h14" />}
          </svg>
        </button>
      </div>

      <nav className="admin-nav">
        <NavItem label="Dashboard" target="dashboard" current={screen} onNav={onNav} icon={<IconDashboard />} />
        {/* Eingang gleich unter dem Dashboard: was dort wartet, ist die Post des
            Tages — nicht ein Bereich unter vielen weiter unten in «Operativ». */}
        {has('mail_eingang') && (
          <NavItem label="Eingang" target="eingang" current={screen} onNav={onNav} icon={<IconMail />} badge={badges?.mailEingang} beta />
        )}
        {has('buero_assistent') && (
          <NavItem label="KI-Assistent" target="assistent" current={screen} onNav={onNav} icon={<IconChat />} beta />
        )}
        {showTaskBoard && (
          <NavItem label="Aufgaben" target="tasks" current={screen} onNav={onNav} icon={<IconTasks />} badge={badges?.tasks} />
        )}
        {has('timekeeping') && (
          <NavItem label="Meine Zeit" target="my-time" current={screen} onNav={onNav} icon={<IconClock />} />
        )}

        {personal && (<>
        <div className="admin-nav-group-label">Personal</div>
        {/* Die Skill-Matrix (`staff-roles`) ist ein Reiter der Mitarbeiter — bis 2026-12
            ein eigener Punkt unter «Stammdaten». */}
        <NavItem label="Mitarbeiter" target="staff" also={['staff-roles']} current={screen} onNav={onNav} icon={<IconUsers />} />
        {isManagement && has('timekeeping') && (
          <NavItem label="Massen-Einstempeln" target="bulk-clockin" current={screen} onNav={onNav} icon={<IconClock />} />
        )}
        {has('hr') && (
          <NavItem label="Absenzen" target="absences" current={screen} onNav={onNav} icon={<IconCalendar />} badge={badges?.absences} />
        )}
        {has('timekeeping') && (
          <NavItem label="Zeitkorrekturen" target="corrections" current={screen} onNav={onNav} icon={<IconClock />} badge={badges?.corrections} />
        )}
        {has('hr') && (
          <>
            <NavItem label="HR-Berichte" target="hr-reports" current={screen} onNav={onNav} icon={<IconDocument />} />
            <NavItem label="Ferien" target="vacation" current={screen} onNav={onNav} icon={<IconCalendar />} />
          </>
        )}
        {has('ferienplanung') && (
          <NavItem label="Ferienplanung" target="ferienplanung" current={screen} onNav={onNav} icon={<IconCalendar />} beta />
        )}
        {/* Wochenplan und Jahresabschluss — bis zum Rückbau (P4) sassen sie in
            «Admin-Tools» und waren damit superadmin-only. Das war ein
            Nebeneffekt des Containers: Wochen-Soll und Überstunden-Reset sind
            Einstellungen des Mandanten, und das Backend stand ohnehin auf
            `require_admin` (Spec §6.5, E7). */}
        {showSettings && (
          <NavItem label="Einstellungen" target="settings" current={screen} onNav={onNav} icon={<IconSettings />} />
        )}
        </>)}
        {showMicrosoft && (
          <NavItem label="Microsoft 365" target="microsoft" current={screen} onNav={onNav} icon={<IconSettings />} />
        )}

        <div className="admin-nav-group-label">Operativ</div>
        <NavItem label="Projekte" target="projects" current={screen} onNav={onNav} icon={<IconFolder />} />
        <NavItem label="Projekt-Entwürfe" target="project-drafts" current={screen} onNav={onNav} icon={<IconDocument />} badge={badges?.drafts} />
        {has('scheduling') && (
          <NavItem label="Einsatzplanung" target="project-schedule" current={screen} onNav={onNav} icon={<IconCalendar />} />
        )}
        <NavItem label="Kundenstamm" target="customers" current={screen} onNav={onNav} icon={<IconAddressBook />} />
        {has('quotes') && (
          <NavItem label="Offerten" target="quotes" current={screen} onNav={onNav} icon={<IconReceipt />} />
        )}
        {has('invoicing') && (
          <NavItem label="Rechnungen" target="invoices" current={screen} onNav={onNav} icon={<IconCash />} />
        )}
        {has('hagelschaden') && (
          <NavItem label="Hagelschaden" target="hagelschaden" current={screen} onNav={onNav} icon={<IconHail />} />
        )}
        {has('lieferschein_erfassung') && (
          <NavItem label="Lieferschein-Eingang" target="delivery-notes" current={screen} onNav={onNav} icon={<IconDocument />} badge={badges?.deliveryNotes} />
        )}
        {has('kreditoren') && (
          <NavItem label={screenTitel('kreditoren', enabledModules)} target="kreditoren" current={screen} onNav={onNav} icon={<IconReceipt />} badge={badges?.kreditoren} />
        )}
        {has('payment_matching') && (
          <NavItem label="Zahlungsabgleich" target="payment-reconciliation" current={screen} onNav={onNav} icon={<IconCash />} />
        )}
        {has('aftersales') && (
          <NavItem label="After Sales" target="aftersales" current={screen} onNav={onNav} icon={<IconAftersales />} />
        )}
        {badges?.betriebsmaterial !== undefined && (
          <NavItem label={'Betriebs\u00ADmaterial'} target="indirect-materials" current={screen} onNav={onNav} icon={<IconTruck />} badge={badges.betriebsmaterial} beta />
        )}

        <div className="admin-nav-group-label">Stammdaten</div>
        <NavItem label="Lieferanten" target="suppliers" current={screen} onNav={onNav} icon={<IconTag />} />
        {has('supplier_wiki') && (
          <NavItem label="Lieferanten-Wiki" target="supplier-wiki" current={screen} onNav={onNav} icon={<IconDocument />} />
        )}
        <NavItem label="Material / Lager" target="materials" current={screen} onNav={onNav} icon={<IconBox />} />
        {isManagement && (
          <NavItem label="Preisregeln" target="pricing-rules" current={screen} onNav={onNav} icon={<IconTag />} />
        )}
        {isManagement && has('quotes') && (
          <NavItem label="Vorlagen" target="quote-templates" current={screen} onNav={onNav} icon={<IconReceipt />} />
        )}

        {mayViewKpis && has('kpis') && (
          <>
            <div className="admin-nav-group-label">Analyse</div>
            <NavItem label="Kennzahlen" target="kpis" current={screen} onNav={onNav} icon={<IconChart />} />
          </>
        )}

        {/* Benutzerverwaltung auch für Admins — sie legen Mitarbeiter an;
            Datensicherung bleibt Management vorbehalten. Der Eintrag
            «Admin-Tools» ist mit P4 entfallen — die Werkzeuge des Betreibers
            stehen auf admin.werkora.ch (Spec §6.5). */}
        <div className="admin-nav-group-label">System</div>
        {personal && (
          <NavItem label="Benutzerverwaltung" target="users" current={screen} onNav={onNav} icon={<IconKey />} />
        )}
        {has('feature_requests') && (
          <NavItem label="Wünsche & Roadmap" target="roadmap" current={screen} onNav={onNav} icon={<IconBulb />} badge={badges?.wishes} />
        )}
        {has('newsletter') && (
          <NavItem label="Werkora News" target="news" current={screen} onNav={onNav} icon={<IconNews />} badge={badges?.news} />
        )}
        {isManagement && has('document_backup') && (
          <NavItem label="Datensicherung" target="document-backup" current={screen} onNav={onNav} icon={<IconDocument />} />
        )}
        {personal && has('datenuebergabe') && (
          <NavItem label="Daten an Werkora" target="datenuebergabe" current={screen} onNav={onNav} icon={<IconUpload />} />
        )}
      </nav>

      <div className="admin-sidebar-footer">
        <button className="admin-switch-btn" onClick={() => { setOffen(false); onSwitchToUser() }} title="Zur Mitarbeiter-App wechseln">
          <svg viewBox="0 0 20 20" fill="currentColor" width="16" height="16">
            <path d="M10 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm-7 9a7 7 0 1 1 14 0H3z" />
          </svg>
          <span>Mitarbeiter-App</span>
        </button>
        {/* Abmelden stand frueher als blosses Symbol am rechten Rand der Zeile und
            wurde uebersehen. Jetzt eine beschriftete Pille unter dem Namen — in der
            schmalen Sidebar (<=1024px) bleibt davon wieder nur das Symbol. */}
        <div className="admin-user-block">
          {/* Klick auf den Namen öffnet «Mein Profil» (Push-Schalter, Darstellung). */}
          <button type="button" className={`admin-user-row${screen === 'profile' ? ' active' : ''}`}
                  onClick={() => onNav('profile')} title="Mein Profil">
            <div className="admin-avatar">{initials}</div>
            <div className="admin-user-info">
              <div className="admin-user-name">{displayName}</div>
              <div className="admin-user-role">{role}</div>
            </div>
          </button>
          <button className="admin-logout-pill" onClick={handleLogout} title="Abmelden">
            <IconLogout />
            <span>Logout</span>
          </button>
        </div>
        <div className="admin-powered-by">
          <span className="powered-by-label">powered by</span>
          <span className="powered-by-logo" role="img" aria-label="Werkora" />
        </div>
      </div>
    </aside>
    {offen && <button type="button" className="admin-sidebar-schleier" aria-label="Menü schliessen" onClick={() => setOffen(false)} />}
    </>
  )
}
