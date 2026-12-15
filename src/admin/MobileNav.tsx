import { useState } from 'react'
import { AdminScreen } from './useAdminNav'
import { logout } from '../api/auth'
import { ModuleName } from '../api/modules'
import { hasKpiAccess, isManagementRole, mayManagePersonal } from '../shared/roles'
import { BetaBadge } from '../shared/BetaBadge'
import {
  IconDashboard, IconFolder, IconClock, IconCash,
  IconUsers, IconAddressBook, IconReceipt, IconCalendar,
  IconDocument, IconBox, IconTag, IconChart, IconKey, IconLogout, IconSettings,
  IconAftersales, IconTasks, IconBulb, IconNews, IconHail, IconMail, IconChat, IconUpload, IconTruck,
} from './AdminIcons'
import { screenTitel } from './screenTitles'
import './mobileDrawer.css'

interface Props {
  screen: AdminScreen
  onNav: (screen: AdminScreen, detailId?: string) => void
  onLoggedOut: () => void
  onSwitchToUser: () => void
  displayName: string
  role: string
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
    /** Betriebsmaterial: Pendenzen; ohne Schlüssel kein Eintrag (Lager + Beta-Flag). */
    betriebsmaterial?: number
  }
  /** Die dem Konto zugeteilte offene Zählung. Sie ist zugleich die Berechtigung
   *  und der Einstieg: Der Eintrag erscheint, sobald eine Tranche ihm gehört —
   *  der zweite Weg dorthin, wenn man nicht auf dem Dashboard steht. */
  inventur?: { count_id: string; offen: number } | null
}

const PRIMARY_TABS: AdminScreen[] = ['dashboard', 'projects', 'corrections', 'invoices']

function IconMenu() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor">
      <path fillRule="evenodd" d="M3 5a1 1 0 0 1 1-1h12a1 1 0 1 1 0 2H4a1 1 0 0 1-1-1zm0 5a1 1 0 0 1 1-1h12a1 1 0 1 1 0 2H4a1 1 0 0 1-1-1zm0 5a1 1 0 0 1 1-1h12a1 1 0 1 1 0 2H4a1 1 0 0 1-1-1z" clipRule="evenodd"/>
    </svg>
  )
}

function IconClipboard() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor">
      <path d="M9 2a1 1 0 0 0-.894.553L7.382 4H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-1.382l-.724-1.447A1 1 0 0 0 11 2H9zm-2 8a1 1 0 0 1 1-1h4a1 1 0 1 1 0 2H8a1 1 0 0 1-1-1zm1 3a1 1 0 1 0 0 2h3a1 1 0 1 0 0-2H8z"/>
    </svg>
  )
}

function IconSwitchUser() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" width="18" height="18">
      <path d="M10 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm-7 9a7 7 0 1 1 14 0H3z"/>
    </svg>
  )
}

export default function MobileNav({ screen, onNav, onLoggedOut, onSwitchToUser, displayName, role, enabledModules, showTaskBoard, showSettings, showMicrosoft, badges, inventur }: Props) {
  const [drawerOpen, setDrawerOpen] = useState(false)

  const initials = displayName.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
  const isManagement = isManagementRole(role)
  const mayViewKpis = hasKpiAccess(role)
  // Personalthemen (Mitarbeiter, Absenzen, Korrekturen, HR, Benutzer): nicht für den Projektleiter.
  const personal = mayManagePersonal(role)
  const has = (m: ModuleName) => enabledModules.includes(m)
  const isMoreActive = !PRIMARY_TABS.includes(screen)
  const hasSecondaryBadge = (personal && (badges?.absences ?? 0) > 0) || (showTaskBoard && (badges?.tasks ?? 0) > 0)
    || (has('lieferschein_erfassung') && (badges?.deliveryNotes ?? 0) > 0)
    || (has('mail_eingang') && (badges?.mailEingang ?? 0) > 0)
    || (has('kreditoren') && (badges?.kreditoren ?? 0) > 0) || (badges?.betriebsmaterial ?? 0) > 0
    || (has('feature_requests') && (badges?.wishes ?? 0) > 0)

  function navigate(target: AdminScreen, detailId?: string) {
    setDrawerOpen(false)
    onNav(target, detailId)
  }

  async function handleLogout() {
    setDrawerOpen(false)
    try { await logout() } catch { /* ignore */ }
    onLoggedOut()
  }

  function handleSwitchToUser() {
    setDrawerOpen(false)
    onSwitchToUser()
  }

  return (
    <>
      {/* Bottom tab bar */}
      <nav className="admin-mobile-tabbar">
        <button
          className={`admin-mobile-tab${screen === 'dashboard' ? ' active' : ''}`}
          onClick={() => navigate('dashboard')}
        >
          <span className="admin-mobile-tab-icon"><IconDashboard /></span>
          <span className="admin-mobile-tab-label">Dashboard</span>
        </button>

        <button
          className={`admin-mobile-tab${screen === 'projects' ? ' active' : ''}`}
          onClick={() => navigate('projects')}
        >
          <span className="admin-mobile-tab-icon"><IconFolder /></span>
          <span className="admin-mobile-tab-label">Projekte</span>
        </button>

        {personal && has('timekeeping') && (
          <button
            className={`admin-mobile-tab${screen === 'corrections' ? ' active' : ''}`}
            onClick={() => navigate('corrections')}
          >
            <span className="admin-mobile-tab-icon">
              <IconClock />
              {(badges?.corrections ?? 0) > 0 && (
                <span className="admin-mobile-tab-badge">{badges!.corrections}</span>
              )}
            </span>
            <span className="admin-mobile-tab-label">Korrekturen</span>
          </button>
        )}

        {has('invoicing') && (
          <button
            className={`admin-mobile-tab${screen === 'invoices' ? ' active' : ''}`}
            onClick={() => navigate('invoices')}
          >
            <span className="admin-mobile-tab-icon">
              <IconCash />
            </span>
            <span className="admin-mobile-tab-label">Rechnungen</span>
          </button>
        )}

        <button
          className={`admin-mobile-tab${isMoreActive ? ' active' : ''}`}
          onClick={() => setDrawerOpen(true)}
        >
          <span className="admin-mobile-tab-icon">
            <IconMenu />
            {hasSecondaryBadge && !isMoreActive && (
              <span className="admin-mobile-tab-dot" />
            )}
          </span>
          <span className="admin-mobile-tab-label">Mehr</span>
        </button>
      </nav>

      {/* Mehr drawer */}
      {drawerOpen && (
        <>
          <div className="admin-mobile-drawer-overlay" onClick={() => setDrawerOpen(false)} />
          <div className="admin-mobile-drawer">
            <div className="admin-mobile-drawer-handle" />

            <div className="admin-mobile-drawer-scroll">
              {/* Frequently used secondary screens */}
              <div className="admin-mobile-drawer-group">
                <div className="admin-mobile-drawer-group-label">Häufig genutzt</div>

                {/* Eingang zuerst — wie in der Seitenleiste direkt unter dem Dashboard. */}
                {has('mail_eingang') && (
                  <button className={`admin-mobile-drawer-item${screen === 'eingang' ? ' active' : ''}`} onClick={() => navigate('eingang')}>
                    <IconMail /><span>Eingang <BetaBadge /></span>
                    {(badges?.mailEingang ?? 0) > 0 && (
                      <span className="admin-mobile-drawer-item-badge">{badges!.mailEingang}</span>
                    )}
                  </button>
                )}
                {has('buero_assistent') && (
                  <button className={`admin-mobile-drawer-item${screen === 'assistent' ? ' active' : ''}`} onClick={() => navigate('assistent')}>
                    <IconChat /><span>KI-Assistent <BetaBadge /></span>
                  </button>
                )}
                {showTaskBoard && (
                  <button className={`admin-mobile-drawer-item${screen === 'tasks' ? ' active' : ''}`} onClick={() => navigate('tasks')}>
                    <IconTasks /><span>Aufgaben</span>
                    {(badges?.tasks ?? 0) > 0 && (
                      <span className="admin-mobile-drawer-item-badge">{badges!.tasks}</span>
                    )}
                  </button>
                )}
                {has('timekeeping') && (
                  <button className={`admin-mobile-drawer-item${screen === 'my-time' ? ' active' : ''}`} onClick={() => navigate('my-time')}>
                    <IconClock /><span>Meine Zeit</span>
                  </button>
                )}
                {inventur && (
                  <button
                    className="admin-mobile-drawer-item"
                    onClick={() => navigate('materials', `inventur:${inventur.count_id}`)}
                  >
                    <IconClipboard /><span>Inventur</span>
                    {inventur.offen > 0 && (
                      <span className="admin-mobile-drawer-item-badge">{inventur.offen}</span>
                    )}
                  </button>
                )}
                {/* Die Skill-Matrix (`staff-roles`) ist ein Reiter der Mitarbeiter. */}
                {personal && (
                  <button className={`admin-mobile-drawer-item${screen === 'staff' || screen === 'staff-roles' ? ' active' : ''}`} onClick={() => navigate('staff')}>
                    <IconUsers /><span>Mitarbeiter</span>
                  </button>
                )}
                {isManagement && has('timekeeping') && (
                  <button className={`admin-mobile-drawer-item${screen === 'bulk-clockin' ? ' active' : ''}`} onClick={() => navigate('bulk-clockin')}>
                    <IconClock /><span>Massen-Einstempeln</span>
                  </button>
                )}
                <button className={`admin-mobile-drawer-item${screen === 'project-drafts' ? ' active' : ''}`} onClick={() => navigate('project-drafts')}>
                  <IconDocument /><span>Projekt-Entwürfe</span>
                  {(badges?.drafts ?? 0) > 0 && (
                    <span className="admin-mobile-drawer-item-badge">{badges!.drafts}</span>
                  )}
                </button>
                {has('scheduling') && (
                  <button className={`admin-mobile-drawer-item${screen === 'project-schedule' ? ' active' : ''}`} onClick={() => navigate('project-schedule')}>
                    <IconCalendar /><span>Einsatzplanung</span>
                  </button>
                )}
                <button className={`admin-mobile-drawer-item${screen === 'customers' ? ' active' : ''}`} onClick={() => navigate('customers')}>
                  <IconAddressBook /><span>Kundenstamm</span>
                </button>
                {has('quotes') && (
                  <button className={`admin-mobile-drawer-item${screen === 'quotes' ? ' active' : ''}`} onClick={() => navigate('quotes')}>
                    <IconReceipt /><span>Offerten</span>
                  </button>
                )}
                {has('hagelschaden') && (
                  <button className={`admin-mobile-drawer-item${screen === 'hagelschaden' ? ' active' : ''}`} onClick={() => navigate('hagelschaden')}>
                    <IconHail /><span>Hagelschaden</span>
                  </button>
                )}
                {has('lieferschein_erfassung') && (
                  <button className={`admin-mobile-drawer-item${screen === 'delivery-notes' ? ' active' : ''}`} onClick={() => navigate('delivery-notes')}>
                    <IconDocument /><span>Lieferschein-Eingang</span>
                    {(badges?.deliveryNotes ?? 0) > 0 && (
                      <span className="admin-mobile-drawer-item-badge">{badges!.deliveryNotes}</span>
                    )}
                  </button>
                )}
                {has('kreditoren') && (
                  <button className={`admin-mobile-drawer-item${screen === 'kreditoren' ? ' active' : ''}`} onClick={() => navigate('kreditoren')}>
                    <IconReceipt /><span>{screenTitel('kreditoren', enabledModules)}</span>
                    {(badges?.kreditoren ?? 0) > 0 && (
                      <span className="admin-mobile-drawer-item-badge">{badges!.kreditoren}</span>
                    )}
                  </button>
                )}
                {personal && has('hr') && (
                  <button className={`admin-mobile-drawer-item${screen === 'absences' ? ' active' : ''}`} onClick={() => navigate('absences')}>
                    <IconCalendar /><span>Absenzen</span>
                    {(badges?.absences ?? 0) > 0 && (
                      <span className="admin-mobile-drawer-item-badge">{badges!.absences}</span>
                    )}
                  </button>
                )}
                {badges?.betriebsmaterial !== undefined && (
                  <button className={`admin-mobile-drawer-item${screen === 'indirect-materials' ? ' active' : ''}`} onClick={() => navigate('indirect-materials')}>
                    <IconTruck /><span>Betriebsmaterial <BetaBadge /></span>
                    {badges.betriebsmaterial > 0 && <span className="admin-mobile-drawer-item-badge">{badges.betriebsmaterial}</span>}
                  </button>
                )}
              </div>

              {/* All remaining screens */}
              <div className="admin-mobile-drawer-group">
                <div className="admin-mobile-drawer-group-label">Alle Bereiche</div>

                {personal && has('hr') && (
                  <>
                    <button className={`admin-mobile-drawer-item${screen === 'hr-reports' ? ' active' : ''}`} onClick={() => navigate('hr-reports')}>
                      <IconDocument /><span>HR-Berichte</span>
                    </button>
                    <button className={`admin-mobile-drawer-item${screen === 'vacation' ? ' active' : ''}`} onClick={() => navigate('vacation')}>
                      <IconCalendar /><span>Ferien</span>
                    </button>
                  </>
                )}
                {personal && has('ferienplanung') && (
                  <button className={`admin-mobile-drawer-item${screen === 'ferienplanung' ? ' active' : ''}`} onClick={() => navigate('ferienplanung')}>
                    <IconCalendar /><span>Ferienplanung <BetaBadge /></span>
                  </button>
                )}
                {has('aftersales') && (
                  <button className={`admin-mobile-drawer-item${screen === 'aftersales' ? ' active' : ''}`} onClick={() => navigate('aftersales')}>
                    <IconAftersales /><span>After Sales</span>
                  </button>
                )}
                <button className={`admin-mobile-drawer-item${screen === 'materials' ? ' active' : ''}`} onClick={() => navigate('materials')}>
                  <IconBox /><span>Material / Lager</span>
                </button>
                {isManagement && (
                  <button className={`admin-mobile-drawer-item${screen === 'pricing-rules' ? ' active' : ''}`} onClick={() => navigate('pricing-rules')}>
                    <IconTag /><span>Lieferantenpreise</span>
                  </button>
                )}
                {isManagement && has('quotes') && (
                  <button className={`admin-mobile-drawer-item${screen === 'quote-templates' ? ' active' : ''}`} onClick={() => navigate('quote-templates')}>
                    <IconReceipt /><span>Vorlagen</span>
                  </button>
                )}
                {mayViewKpis && has('kpis') && (
                  <button className={`admin-mobile-drawer-item${screen === 'kpis' ? ' active' : ''}`} onClick={() => navigate('kpis')}>
                    <IconChart /><span>Kennzahlen</span>
                  </button>
                )}
                {personal && (
                  <button className={`admin-mobile-drawer-item${screen === 'users' ? ' active' : ''}`} onClick={() => navigate('users')}>
                    <IconKey /><span>Benutzerverwaltung</span>
                  </button>
                )}
                {has('feature_requests') && (
                  <button className={`admin-mobile-drawer-item${screen === 'roadmap' ? ' active' : ''}`} onClick={() => navigate('roadmap')}>
                    <IconBulb /><span>Wünsche &amp; Roadmap</span>
                    {(badges?.wishes ?? 0) > 0 && (
                      <span className="admin-mobile-drawer-item-badge">{badges!.wishes}</span>
                    )}
                  </button>
                )}
                {has('newsletter') && (
                  <button className={`admin-mobile-drawer-item${screen === 'news' ? ' active' : ''}`} onClick={() => navigate('news')}>
                    <IconNews /><span>Werkora News</span>
                    {(badges?.news ?? 0) > 0 && <span className="admin-mobile-drawer-item-badge">{badges!.news}</span>}
                  </button>
                )}
                {isManagement && has('document_backup') && (
                  <button className={`admin-mobile-drawer-item${screen === 'document-backup' ? ' active' : ''}`} onClick={() => navigate('document-backup')}>
                    <IconDocument /><span>Datensicherung</span>
                  </button>
                )}
                {personal && has('datenuebergabe') && (
                  <button className={`admin-mobile-drawer-item${screen === 'datenuebergabe' ? ' active' : ''}`} onClick={() => navigate('datenuebergabe')}>
                    <IconUpload /><span>Daten an Werkora</span>
                  </button>
                )}
                {/* Wochenplan und Jahresabschluss — sassen bis zum Rückbau (P4)
                    in «Admin-Tools» und waren damit superadmin-only, als
                    Nebeneffekt des Containers (Spec §6.5, E7). */}
                {showSettings && (
                  <button className={`admin-mobile-drawer-item${screen === 'settings' ? ' active' : ''}`} onClick={() => navigate('settings')}>
                    <IconSettings /><span>Einstellungen</span>
                  </button>
                )}
                {showMicrosoft && (
                  <button className={`admin-mobile-drawer-item${screen === 'microsoft' ? ' active' : ''}`} onClick={() => navigate('microsoft')}>
                    <IconSettings /><span>Microsoft 365</span>
                  </button>
                )}
              </div>
            </div>

            <div className="admin-mobile-drawer-divider" />

            <div className="admin-mobile-drawer-footer">
              <button className="admin-mobile-switch-btn" onClick={handleSwitchToUser}>
                <IconSwitchUser />
                <span>Zur Mitarbeiter-App</span>
              </button>
              {/* Beschriftete Pille unter dem Namen — gleiche Anordnung wie in der
                  Desktop-Sidebar, siehe AdminSidebar.tsx. */}
              <div className="admin-mobile-user-block">
                {/* Klick auf den Namen öffnet «Mein Profil» — wie in der Desktop-Leiste. */}
                <button type="button" className="admin-mobile-user-row" onClick={() => navigate('profile')}
                        title="Mein Profil">
                  <div className="admin-mobile-avatar">{initials}</div>
                  <div className="admin-mobile-user-info">
                    <div className="admin-mobile-user-name">{displayName}</div>
                    <div className="admin-mobile-user-role">{role}</div>
                  </div>
                </button>
                <button className="admin-mobile-logout-pill" onClick={handleLogout} title="Abmelden">
                  <IconLogout />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  )
}
