import { Fragment, Suspense, lazy, useCallback, useEffect, useState, type JSX } from 'react'
import { UserInfo } from '../api/auth'
import { getAdminDashboard, AdminDashboard } from '../api/admin'
import AdminSidebar from './AdminSidebar'
import MobileNav from './MobileNav'
import RequireModule from './RequireModule'
import { useAdminNav, AdminScreen, RUECKSPRUNG_ZIELE } from './useAdminNav'
import { useScreenBack } from '../shared/backButton'
import { useIsMobile } from './useIsMobile'
import { useGuardedNav } from './useGuardedNav'
import { UnsavedChangesDialog } from './components/UnsavedChangesDialog'
import DashboardScreen from './dashboard/DashboardScreen'
import TaskBoardScreen from './tasks/TaskBoardScreen'
import StaffScreen from './personal/StaffScreen'
import BulkClockInScreen from './personal/BulkClockInScreen'
import MyTimeScreen from './personal/MyTimeScreen'
import AbsencesScreen from './personal/AbsencesScreen'
import CorrectionsScreen from './personal/CorrectionsScreen'
import HrReportsScreen from './personal/HrReportsScreen'
import VacationOverviewScreen from './personal/VacationOverviewScreen'
import ProjectsScreen from './operative/ProjectsScreen'
import ProjectDraftsScreen from './operative/ProjectDraftsScreen'
import ProjectScheduleScreen from './operative/ProjectScheduleScreen'
import MaterialsScreen from './operative/MaterialsScreen'
import QuotesScreen from './operative/QuotesScreen'
import InvoicesScreen from './operative/InvoicesScreen'
import AftersalesScreen from './operative/AftersalesScreen'
import PaymentReconciliationScreen from './operative/PaymentReconciliationScreen'
import PricingRulesScreen from './operative/PricingRulesScreen'
import QuoteTemplatesScreen from './operative/QuoteTemplatesScreen'
import SuppliersScreen from './masterdata/SuppliersScreen'
import SupplierWikiScreen from './wiki/SupplierWikiScreen'
import UsersScreen from './system/UsersScreen'
import DocumentBackupScreen from './system/DocumentBackupScreen'
import SettingsScreen from './configuration/SettingsScreen'
import KpiScreen from './kpis/KpiScreen'
import HelpBubble from '../shared/HelpBubble'
import { useWishAttention } from '../shared/useMyWishes'
import { useNewsUngelesen } from '../shared/news/useNews'
import { SCREEN_TITLES, screenTitel } from './screenTitles'
import EasterEggs from './eastereggs/EasterEggs'
import { ProjektAbgeschlossenDialog } from './components/ProjektAbgeschlossenDialog'
import MandantenLogo from './eastereggs/MandantenLogo'
import { trackNav } from '../shared/breadcrumbs'
import { zaehleSprung, type SprungWeg } from './querverweisZaehler'
import { DEEP_LINK_EVENT, takeCustomerDeepLink, takeKpiDeepLink, takeProjectDeepLink } from '../shared/deepLink'
import type { ProjectTab } from './operative/projectDetail/ProjectTabBar'
import { hasModule, indirectMaterialsAn, isFeatureEnabled } from '../api/modules'
import { hasWerkzeug } from '../api/serviceBegleitung'
import { getKreditorenZaehler, type KreditorZaehler } from '../api/kreditoren'
import { appointmentJumpState, readScheduleView, writeScheduleView } from './operative/scheduleViewState'
import { hasKpiAccess, isManagementRole, isPersonalScreen, mayManagePersonal } from '../shared/roles'
import { Theme, loadTheme, applyTheme, toggleTheme as flipTheme } from '../theme'
import './tokens.css'
import './admin.css'
import './mobile.css'

// Nachgeladen statt im Haupt-Bundle: der Haupt-Chunk stand am 20261004 bei 2'095 kB, knapp
// unter den 2 MiB, ab denen Workbox nicht mehr precacht. Eigene Chunks landen trotzdem im Precache.
const CustomersScreen = lazy(() => import('./operative/CustomersScreen'))
const AdminProfileScreen = lazy(() => import('./system/AdminProfileScreen'))
const HagelschadenScreen = lazy(() => import('./operative/hagelschaden/HagelschadenScreen'))
const DeliveryNotesScreen = lazy(() => import('./operative/DeliveryNotesScreen'))
const MailEingangScreen = lazy(() => import('./eingang/MailEingangScreen'))
const FerienplanungScreen = lazy(() => import('./ferienplanung/FerienplanungScreen'))
const MicrosoftScreen = lazy(() => import('./configuration/MicrosoftScreen'))
const DatenuebergabeScreen = lazy(() => import('./datenuebergabe/DatenuebergabeScreen'))
const KreditorenScreen = lazy(() => import('./einkauf/KreditorenScreen'))
const BuchhaltungScreen = lazy(() => import('./buchhaltung/BuchhaltungScreen'))
const AssistentScreen = lazy(() => import('./assistent/AssistentScreen'))
const RoadmapSeite = lazy(() => import('./RoadmapSeite'))
const NewsSeite = lazy(() => import('./NewsSeite'))
const BetriebsmaterialScreen = lazy(() => import('./indirectMaterials/BetriebsmaterialScreen'))

function ComingSoon({ title }: { title: string }) {
  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <div className="admin-page-title">{title}</div>
          <div className="admin-page-subtitle">Wird in Phase 5 implementiert.</div>
        </div>
      </div>
      <div className="admin-loading" style={{ height: 300, flexDirection: 'column', gap: 16 }}>
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ opacity: 0.3 }}>
          <path d="M12 6v6l4 2"/><circle cx="12" cy="12" r="10"/>
        </svg>
        <span>Kommt bald</span>
      </div>
    </div>
  )
}

interface Props {
  user: UserInfo
  logoUrl: string
  tenantName: string
  canton: string
  onLoggedOut: () => void
  onSwitchToUser: () => void
}


/** Einen gemerkten Sprung ausführen (shared/deepLink.ts). Ausserhalb der
 *  Komponente, damit der Listener unten keine veraltete Closure festhält. */
function springe(
  ziel: (screen: AdminScreen, detailId?: string) => void,
  setTab: (tab: ProjectTab) => void,
) {
  // Montags-Push des Kennzahlen-Assistenten (docs/specs/kennzahlen-assistent.md
  // §4.7): `assistent:<id>` als detailId, KpiScreen löst ihn auf.
  const kpi = takeKpiDeepLink()
  if (kpi) {
    ziel('kpis', `assistent:${kpi.briefingId ?? ''}`)
    return
  }
  const customer = takeCustomerDeepLink()
  if (customer) {
    ziel('customers', customer.customerId)
    return
  }
  const link = takeProjectDeepLink()
  if (!link) return
  setTab(link.tab)
  ziel('projects', link.projectId)
}

export default function AdminApp({ user, logoUrl, tenantName, canton, onLoggedOut, onSwitchToUser }: Props) {
  const { screen, detailId, resetTick, nav, clearDetail, previous } = useAdminNav()
  const isMobile = useIsMobile()
  const [dashboard, setDashboard] = useState<AdminDashboard | null>(null)
  const [theme, setTheme] = useState<Theme>(() => loadTheme())
  // Jede Navigation läuft über `guardedNav`: hat die offene Detailmaske
  // ungespeicherte Änderungen, wird erst gefragt (Speichern / Verwerfen / Abbrechen).
  const { pending: pendingNav, guardedNav: navMitAbfrage, save: savePendingNav, discard: commitPendingNav, cancel: cancelPendingNav } =
    useGuardedNav(nav)
  // Querverweis-Zähler (docs/specs/querverweis-zaehler.md): jeder Sprung, den ein
  // Mensch auslöst, wird mit Weg gezählt — `guardedNav` (an die Screens) als Verweis,
  // Sidebar/MobileNav als Menü, der Hilfe-Chat als Hilfe. Zurück-Taste und Sprünge
  // aus Mail/Push gehen über `navMitAbfrage` am Zähler vorbei: sie sind kein Klick auf einen Verweis.
  const sprung = (weg: SprungWeg) => (next: AdminScreen, id?: string) => {
    zaehleSprung(screen, next, weg)
    navMitAbfrage(next, id)
  }
  const guardedNav = sprung('link')
  const menuNav = sprung('menu')
  // Reiter aus einem Deep-Link (Button in einer Info-Mail). Nur gesetzt, solange
  // der Sprung noch nicht verbraucht ist — er gilt für genau eine Projektmaske.
  const [deepLinkTab, setDeepLinkTab] = useState<ProjectTab | null>(null)

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  // Der Sprung aus der Mail. Er wartet seit dem App-Start in shared/deepLink.ts
  // und wird hier abgeholt, weil erst jetzt jemand da ist, der ihn ausführen
  // kann. Bewusst ohne `guardedNav`: beim Mount der Admin-App gibt es noch
  // keine offene Maske mit ungespeicherten Änderungen.
  //
  // Leere Deps: der Sprung ist ein Startereignis, kein Zustand. `nav` und
  // `takeProjectDeepLink` sind absichtlich nicht in der Liste — ein zweiter Lauf
  // fände ohnehin nichts mehr vor, würde aber eine begonnene Navigation
  // überschreiben.
  useEffect(() => {
    springe(nav, setDeepLinkTab)
    // nav entsteht je Render neu und würde den Sprung wiederholen (siehe oben).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Eine Push bei OFFENER App: der Service Worker meldet sie, App.tsx merkt sich
  // den Sprung und löst DEEP_LINK_EVENT aus. Jetzt mit `navMitAbfrage` — es kann
  // eine Maske mit ungespeicherten Änderungen offen sein. Neu angemeldet bei
  // jedem neuen `navMitAbfrage`, damit nie eine veraltete Navigation springt.
  useEffect(() => {
    const beiSprung = () => springe(navMitAbfrage, setDeepLinkTab)
    window.addEventListener(DEEP_LINK_EVENT, beiSprung)
    return () => window.removeEventListener(DEEP_LINK_EVENT, beiSprung)
  }, [navMitAbfrage])

  const toggleTheme = () => setTheme(flipTheme)

  // Hardware-/Browser-Zurück im Admin-Bereich. Der Bereich navigiert über
  // `useAdminNav` und hat damit einen eigenen Verlauf — App.tsx kann ihn nicht
  // abtragen, also meldet sich AdminApp hier selbst an.
  //
  // Der Weg führt bewusst über `navMitAbfrage` und nicht über `nav`: sonst wäre der
  // Zurück-Knopf der eine Ausgang, der die «ungespeicherte Änderungen»-Abfrage
  // umgeht — ausgerechnet der, den man am leichtesten versehentlich trifft.
  //
  // `false` an der Wurzel (Dashboard, ohne Verlauf): dann übernimmt App.tsx und
  // führt zurück in die Mitarbeiter-App bzw. verschluckt den Druck.
  useScreenBack(true, () => {
    if (!previous) return false
    navMitAbfrage(previous.screen, previous.detailId ?? undefined)
    return true
  })

  // Lieferantenrechnungen (docs/specs/lieferantenrechnung-bexio.md §8.1): eigene
  // Zähler-Route statt eines Felds im Dashboard. Der Screen führt sie nach jedem
  // Laden seiner Liste selbst nach (onZaehler).
  const kreditorenAktiv = hasModule(user, 'kreditoren')
  const [kreditorenZaehler, setKreditorenZaehler] = useState<KreditorZaehler | null>(null)

  const loadDashboard = useCallback(async () => {
    if (kreditorenAktiv) {
      getKreditorenZaehler().then(setKreditorenZaehler).catch(() => { /* Zahl bleibt, wie sie war */ })
    }
    try { setDashboard(await getAdminDashboard()) } catch { /* ignore */ }
  }, [kreditorenAktiv])

  // Deckt auch den Start ab: useAdminNav beginnt immer auf 'dashboard'. Bis
  // 2026-11 lud ein zweiter Mount-Effect das Dashboard beim Start ein zweites Mal.
  useEffect(() => { if (screen === 'dashboard') loadDashboard() }, [screen, loadDashboard])
  // Rückkehr in die App (am Handy: aus dem Hintergrund geholt) frischt das
  // Dashboard auf, solange es offen ist. Sonst standen dort Zahlen von vor
  // Stunden, und der Dialog dahinter zählte anders (Spec
  // kachel-projekte-ueberfaellig.md §2.2). Kein Intervall — das Dashboard kostet
  // ein gutes Dutzend Abfragen.
  useEffect(() => {
    if (screen !== 'dashboard') return
    const beiRueckkehr = () => { if (document.visibilityState === 'visible') loadDashboard() }
    document.addEventListener('visibilitychange', beiRueckkehr)
    return () => document.removeEventListener('visibilitychange', beiRueckkehr)
  }, [screen, loadDashboard])

  // Zahl am Navigationspunkt «Wünsche & Roadmap» — wie das Abzeichen
  // «Feature-Anfragen» auf admin.werkora.ch, nur aus Sicht des Einreichers:
  // ungelesene Nachrichten plus offene Rückfragen (feature-anfragen.md §7.1a).
  // Geladen von der Hilfe-Blase bzw. der Roadmap, hier nur abgelesen.
  const wishAttention = useWishAttention()
  const newsUngelesen = useNewsUngelesen(hasModule(user, 'newsletter'))

  const badges = {
    corrections: dashboard?.pending_corrections ?? 0,
    absences: dashboard?.pending_absences ?? 0,
    invoices: dashboard?.open_invoices ?? 0,
    drafts: dashboard?.pending_drafts ?? 0,
    tasks: dashboard?.my_open_tasks ?? 0,
    wishes: hasModule(user, 'feature_requests') ? wishAttention : 0,
    news: newsUngelesen,
    deliveryNotes: dashboard?.pending_delivery_notes ?? 0,
    mailEingang: dashboard?.pending_mail_eingang ?? 0,
    kreditoren: kreditorenZaehler?.badge ?? 0,
    ...(indirectMaterialsAn(user) ? { betriebsmaterial: dashboard?.indirect_materials_offen ?? 0 } : {}),
  }

  const isManagement = isManagementRole(user.role)
  // «Einstellungen»: Geschäftsleitung — und wer «Arbeitszeiten verwalten» trägt
  // (docs/specs/zeit-verwalten-recht.md). Der Server rechnet es (/pwa/me).
  const showSettings = (isManagement || !!user.zeit_einstellungen) && mayManagePersonal(user.role)
  // «Microsoft 365»: Beta-Feature je Konto; das Backend prüft dasselbe (require_feature).
  const showMicrosoft = isFeatureEnabled(user, 'microsoft_verbindung')
  const mayViewKpis = hasKpiAccess(user.role)
  const mayPersonal = mayManagePersonal(user.role) // Backend: require_personal

  const enabledModules = user.enabled_modules ?? []
  const guard = (mod: Parameters<typeof RequireModule>[0]['module'], el: JSX.Element) => (
    <RequireModule module={mod} enabledModules={enabledModules}>{el}</RequireModule>
  )

  // Diagnose-Breadcrumb je Screenwechsel (Spec docs/specs/support-ticket.md §5.3).
  useEffect(() => { trackNav(screen) }, [screen])

  // Modul 'help_bot' = Master-Schalter; Feature-Flag 'help_bot_admin' = unabhängiger
  // Schalter für den Admin-Bereich (Default an). Support analog mit
  // 'support'/'support_admin', unabhängig vom Hilfe-Bot (Spec §6.1).
  const showHelp = hasModule(user, 'help_bot') && isFeatureEnabled(user, 'help_bot_admin')
  const showSupport = hasModule(user, 'support') && isFeatureEnabled(user, 'support_admin')
  // Wünsche & Roadmap (docs/specs/feature-anfragen.md §5): nur das Modul,
  // beta-bewusst aus /pwa/me. Admins sind nie user_light.
  const showWishes = hasModule(user, 'feature_requests')
  const showHelpBubble = showHelp || showSupport || showWishes
  // Modul 'task_board' schaltet das Board an/ab; das gleichnamige Feature-Flag
  // hält nur die Schwellwert-Parameter (feature_registry.py).
  const showTaskBoard = hasModule(user, 'task_board')

  function renderScreen() {
    // 'users' fehlt hier bewusst: die Benutzerverwaltung steht auch dem Admin offen
    // (Mitarbeiter anlegen, Passwort/PIN setzen). Was er dort darf, regelt die
    // Rollen-Matrix im Backend (agents/routers/admin_users.py) und UsersScreen.
    if ((screen === 'staff-roles' || screen === 'pricing-rules' || screen === 'quote-templates' || screen === 'bulk-clockin' || screen === 'document-backup') && !isManagement) {
      return <ComingSoon title="Kein Zugriff" />
    }
    if ((screen === 'settings' && !showSettings) || (screen === 'microsoft' && !showMicrosoft)) {
      return <ComingSoon title="Kein Zugriff" />
    }
    if (!mayPersonal && isPersonalScreen(screen)) {
      return <ComingSoon title="Kein Zugriff" />
    }
    if (screen === 'kpis' && !mayViewKpis) {
      return <ComingSoon title="Kein Zugriff" />
    }
    switch (screen) {
      case 'dashboard':    return (
        <DashboardScreen
          dashboard={dashboard}
          onNav={guardedNav}
          onBadgeChange={loadDashboard}
          showReminders={hasModule(user, 'reminders')}
          projektleiterFilter={mayViewKpis}
          onOverdueCount={n => setDashboard(d => (d && d.projects_overdue !== n ? { ...d, projects_overdue: n } : d))}
        />
      )
      case 'tasks':        return showTaskBoard
        ? <TaskBoardScreen
            onNav={(next, id, tab) => {
              // Der Reiter reist über denselben Weg wie der aus einer Info-Mail:
              // die Projektmaske liest ihn nur beim Öffnen.
              setDeepLinkTab(tab ?? null)
              guardedNav(next, id)
            }}
            onBadgeChange={loadDashboard}
            showReminders={hasModule(user, 'reminders')}
          />
        : <ComingSoon title="Kein Zugriff" />
      case 'my-time':      return guard('timekeeping', <MyTimeScreen user={user} onLoggedOut={onLoggedOut} />)
      case 'staff': // `staff-roles` = Reiter Skill-Matrix (Herleitung in StaffScreen)
      case 'staff-roles':  return <StaffScreen actingRole={user.role} filialen={isFeatureEnabled(user, 'filialen')}
                                                personalordner={isFeatureEnabled(user, 'personalordner')} skillMatrix={isManagement}
                                                tab={screen === 'staff-roles' ? 'skills' : 'liste'}
                                                onTab={t => guardedNav(t === 'skills' ? 'staff-roles' : 'staff')} onIndirectMaterials={indirectMaterialsAn(user) ? z => guardedNav('materials', z) : undefined} />
      case 'bulk-clockin': return guard('timekeeping', <BulkClockInScreen />)
      case 'absences':     return guard('hr', (
        <AbsencesScreen
          onBadgeChange={loadDashboard}
          canton={canton}
          // WW-58: Datum anklicken → Einsatzplanung auf diesem Tag, in einer
          // Ansicht mit allen Mitarbeitern (Plantafel, sonst Tagesplan, sonst
          // Woche) und ohne ausgeblendete — gefragt ist «wer ist sonst noch weg».
          onOpenSchedule={hasModule(user, 'scheduling') ? date => {
            writeScheduleView({
              ...readScheduleView(), date, view: 'plantafel', viewFallback: ['gantt', 'week'], hiddenStaff: [],
            })
            guardedNav('project-schedule')
          } : undefined}
        />
      ))
      case 'corrections':  return guard('timekeeping', <CorrectionsScreen onBadgeChange={loadDashboard} />)
      case 'hr-reports':   return guard('hr', <HrReportsScreen />)
      case 'vacation':     return guard('hr', <VacationOverviewScreen />)
      case 'ferienplanung': return guard('ferienplanung', (
        <FerienplanungScreen
          darfPflegen={isManagement}
          assistent={isManagement && hasModule(user, 'ferienplanung_assistent')}
          onBadgeChange={loadDashboard}
          onOpenSchedule={hasModule(user, 'scheduling') ? date => {
            writeScheduleView({
              ...readScheduleView(), date, view: 'plantafel', viewFallback: ['gantt', 'week'], hiddenStaff: [],
            })
            guardedNav('project-schedule')
          } : undefined}
        />
      ))
      // detailId ist entweder 'new' (Neu-Maske) oder eine Projekt-id (Direktsprung
      // aus der Einsatzplanung).
      case 'projects':     return (
        <ProjectsScreen
          openNew={detailId === 'new'}
          onConsumedNew={clearDetail}
          openProjectId={detailId && detailId !== 'new' ? detailId : undefined}
          openProjectTab={deepLinkTab ?? undefined}
          onConsumedProjectId={() => { clearDetail(); setDeepLinkTab(null) }}
          onOpenCustomer={id => guardedNav('customers', id)}
          // Sprung aus Planung, Offerten oder Hagelschaden → Maske → Zurück
          // landet wieder dort (Liste der Ziele: RUECKSPRUNG_ZIELE).
          onReturnFromJump={previous && RUECKSPRUNG_ZIELE.has(previous.screen)
            ? () => navMitAbfrage(previous.screen) : undefined}
          // Der Zurück-Knopf nennt das Ziel («← Einsatzplanung», WW-105).
          returnLabel={previous && RUECKSPRUNG_ZIELE.has(previous.screen)
            ? screenTitel(previous.screen, user.enabled_modules) : undefined}
          // Gegenrichtung: Kachel «Termine» → Einsatzplanung auf der Woche des
          // Termins und auf dessen Team (WW-62). Datum und Team gehen über die
          // gemerkte Ansicht der Planung (scheduleViewState.ts), nicht über
          // einen weiteren Nav-Parameter.
          onOpenSchedule={hasModule(user, 'scheduling') ? (date, teamIds) => {
            writeScheduleView(appointmentJumpState(readScheduleView(), date, teamIds))
            guardedNav('project-schedule')
          } : undefined}
        />
      )
      case 'project-drafts': return <ProjectDraftsScreen user={user} onBadgeChange={loadDashboard} />
      case 'project-schedule': return guard('scheduling', (
        <ProjectScheduleScreen canton={canton} onNav={guardedNav}
          hagelVorschlaege={hasModule(user, 'hagelschaden') && isFeatureEnabled(user, 'hagelschaden_disposition')}
          einsatzStand={hasWerkzeug(user, 'unterwegs_meldung')}
          terminwahl={hasWerkzeug(user, 'terminwahl')} ohneBoard={!hasModule(user, 'task_board')} />
      ))
      // detailId = Kunden-id aus einer Erinnerung (Dashboard, Mail-Knopf).
      case 'customers':    return (
        <CustomersScreen
          onOpenProject={id => guardedNav('projects', id)}
          openCustomerId={detailId ?? undefined}
          onConsumedCustomerId={clearDetail}
        />
      )
      case 'quotes':       return guard('quotes', (
        <QuotesScreen initialStatus={detailId} onConsumed={clearDetail}
          onOpenProject={id => guardedNav('projects', id)} />
      ))
      // detailId = Statusfilter beim Einstieg (Kachel «Rechnungen offen» → 'gesendet',
      // Wochenanalyse → 'ueberfaellig').
      case 'invoices':     return guard('invoicing', (
        <InvoicesScreen onBadgeChange={loadDashboard} onNav={guardedNav}
          initialStatus={detailId} onConsumed={clearDetail} />
      ))
      case 'delivery-notes': return guard('lieferschein_erfassung', (
        <DeliveryNotesScreen onChanged={loadDashboard} />
      ))
      // Lieferantenrechnungen (docs/specs/lieferantenrechnung-bexio.md §8.1).
      // Mit dem Buchhaltungsassistenten wird der Bereich zum Chat (Spec
      // buchhaltungs-chat-bexio.md Teil A); ohne bleibt die Lieferantenrechnungs-Liste.
      case 'kreditoren': return guard('kreditoren', hasModule(user, 'beleg_assistent') ? <BuchhaltungScreen /> : (
        <KreditorenScreen startZaehler={kreditorenZaehler} onZaehler={setKreditorenZaehler} />
      ))
      // Mail-Eingang (docs/specs/mail-eingang-triage.md §10): Vorschläge aus
      // weitergeleiteten Mails. Büro-Oberfläche — die Monteur-App kennt ihn nicht.
      case 'eingang': return guard('mail_eingang', (
        <MailEingangScreen
          onChanged={loadDashboard}
          mitAssistent={enabledModules.includes('buero_assistent')}
          // Der Reiter reist wie beim Aufgaben-Board: ein abgelegter Anhang
          // öffnet das Projekt gleich auf «Dokumente».
          onNav={(next, id, tab) => { setDeepLinkTab(tab ?? null); guardedNav(next, id) }}
        />
      ))
      // Büro-Assistent (docs/specs/buero-assistent-chat.md): Mails und Kontext im Chat
      // durchsuchen. detailId `mail:<id>` = Einstieg aus dem Eingang.
      case 'assistent': return guard('buero_assistent', (
        <AssistentScreen startMail={detailId?.startsWith('mail:') ? detailId.slice(5) : undefined}
          onConsumed={clearDetail} onNav={guardedNav} />
      ))
      case 'hagelschaden': return guard('hagelschaden', (
        <HagelschadenScreen
          userId={user.authorized_user_id}
          onOpenProject={(id, tab) => { setDeepLinkTab(tab ?? null); guardedNav('projects', id) }}
          onOpenSchedule={enabledModules.includes('scheduling') ? () => guardedNav('project-schedule') : undefined}
        />
      ))
      case 'aftersales':   return guard('aftersales', <AftersalesScreen />)
      case 'payment-reconciliation': return guard('payment_matching', <PaymentReconciliationScreen />)
      case 'suppliers':    return <SuppliersScreen kreditoren={hasModule(user, 'kreditoren')} />
      case 'supplier-wiki': return guard('supplier_wiki', <SupplierWikiScreen />)
      case 'roadmap':      return guard('feature_requests', (
        <RoadmapSeite userId={user.authorized_user_id} role={user.role} compact={isMobile} />
      ))
      case 'news':         return guard('newsletter', <NewsSeite onNav={s => sprung('link')(s)} />)
      case 'materials':    return <MaterialsScreen user={user} detailId={detailId ?? undefined} onConsumed={clearDetail} onNav={guardedNav} />
      case 'indirect-materials': return indirectMaterialsAn(user)
        ? <BetriebsmaterialScreen sprung={detailId ?? undefined} onConsumed={clearDetail} onStammsatz={z => guardedNav('materials', z)} />
        : <ComingSoon title="Kein Zugriff" />
      case 'pricing-rules':return <PricingRulesScreen />
      case 'quote-templates': return <QuoteTemplatesScreen user={user} />
      case 'users':        return (
        // «Zusatzrechte» (docs/specs/ferien-freigabe-recht.md §4,
        // lieferschein-erfassung.md §3.5): vergeben nur Management/Superadmin,
        // und jedes Recht nur dort, wo es wirkt — «Ferien freigeben» mit dem
        // Beta-Feature, «Wareneingang» mit dem Modul. Der Server lehnt den
        // Rest ohnehin ab (services/permissions.py::grantable_permissions).
        <UsersScreen
          actingRole={user.role}
          permissionOptions={
            (user.role === 'management' || user.role === 'superadmin')
              ? [
                  ...(isFeatureEnabled(user, 'ferien_freigabe_recht') ? ['absence_approve'] : []),
                  ...(hasModule(user, 'lieferschein_erfassung') ? ['wareneingang'] : []),
                  // Neue Zahlungsverbindung einer Lieferantenrechnung freigeben (E5).
                  ...(hasModule(user, 'kreditoren') ? ['kreditoren_iban'] : []),
                  // Zeitkorrekturen + Wochenplan/Jahresabschluss (zeit-verwalten-recht.md).
                  ...(isFeatureEnabled(user, 'zeit_verwalten_recht') ? ['zeit_verwalten'] : []),
                ]
              : []
          }
        />
      )
      case 'kpis':         return guard('kpis', <KpiScreen detailId={detailId} onNavigate={(s, id) => guardedNav(s, id)} />)
      case 'document-backup': return guard('document_backup', <DocumentBackupScreen />)
      // Termindauer/Terminfarben/Filialen/Stundensätze schreibt nur die Geschäftsleitung
      // (require_management).
      // Terminfarben gibt es nur mit Einsatzplanung — das Flag ist fest im Produkt
      // (workflow-bereinigung §4.1), entscheiden muss deshalb das Modul.
      case 'settings':     return <SettingsScreen terminDauer={isManagement && hasWerkzeug(user, 'terminwahl')}
                                                  terminFarben={isManagement && hasModule(user, 'scheduling') && isFeatureEnabled(user, 'termin_farbkategorien')}
                                                  filialen={isManagement && isFeatureEnabled(user, 'filialen')}
                                                  stundensaetze={isManagement} />
      case 'microsoft':    return <MicrosoftScreen />
      case 'datenuebergabe': return guard('datenuebergabe', <DatenuebergabeScreen />)
      case 'profile':      return (
        <AdminProfileScreen user={user} tenantName={tenantName} theme={theme}
                            onToggleTheme={toggleTheme} onLoggedOut={onLoggedOut} />
      )
      default:             return <ComingSoon title={SCREEN_TITLES[screen]} />
    }
  }

  const themeToggle = (
    <button
      type="button"
      className="admin-btn-icon admin-theme-toggle"
      onClick={toggleTheme}
      title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
      aria-label="Theme wechseln"
    >
      {theme === 'dark' ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="4"/>
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>
        </svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"/>
        </svg>
      )}
    </button>
  )

  // Mobile und Desktop teilen bewusst EINEN Baum: <main> und der Screen-Inhalt
  // behalten beim Breakpoint-Wechsel (useIsMobile) ihre React-Identität, sonst
  // verliert der Admin beim Fenster-Verschieben/-Verkleinern seinen kompletten
  // Screen-State (offenes Projekt, Offerten-Editor, Formulareingaben).
  return (
    <div className={isMobile ? 'admin-shell-mobile' : 'admin-shell'}>
      {!isMobile && (
        <AdminSidebar
          screen={screen}
          onNav={menuNav}
          onLoggedOut={onLoggedOut}
          onSwitchToUser={onSwitchToUser}
          displayName={user.display_name}
          role={user.role}
          tenantName={tenantName}
          enabledModules={user.enabled_modules ?? []}
          showTaskBoard={showTaskBoard}
          showSettings={showSettings}
          showMicrosoft={showMicrosoft}
          badges={badges}
        />
      )}
      <main className={isMobile ? 'admin-content admin-content-mobile' : 'admin-content'}>
        <div className="admin-content-inner">
          <div className={isMobile ? 'admin-content-topbar admin-content-topbar--mobile' : 'admin-content-topbar'}>
            {isMobile && <div className="admin-mobile-topbar-title">{screenTitel(screen, user.enabled_modules)}</div>}
            {themeToggle}
            <MandantenLogo user={user} logoUrl={logoUrl} tenantName={tenantName} />
          </div>
          <Fragment key={`${screen}:${resetTick}`}>
            <Suspense fallback={<div className="admin-loading"><div className="admin-spinner" /> Laden…</div>}>
              {renderScreen()}
            </Suspense>
          </Fragment>
        </div>
      </main>
      {isMobile && (
        <MobileNav
          screen={screen}
          onNav={menuNav}
          onLoggedOut={onLoggedOut}
          onSwitchToUser={onSwitchToUser}
          displayName={user.display_name}
          role={user.role}
          enabledModules={user.enabled_modules ?? []}
          showTaskBoard={showTaskBoard}
          showSettings={showSettings}
          showMicrosoft={showMicrosoft}
          badges={badges}
          inventur={user.inventur_offen ?? null}
        />
      )}
      {/* Meilenstein-Animationen (Feature `eastereggs`). Prueft Flag und
          Rolle selbst und rendert sonst nichts — siehe eastereggs/EasterEggs.tsx. */}
      <EasterEggs user={user} />
      <ProjektAbgeschlossenDialog />
      {showHelpBubble && (
        <HelpBubble
          showHelp={showHelp}
          showSupport={showSupport}
          showWishes={showWishes}
          onOpenRoadmap={() => sprung('hilfe')('roadmap')}
          route={screen}
          appContext="admin"
          user={user}
          // Über guardedNav: auch ein Sprung aus dem Hilfe-Chat fragt nach
          // ungespeicherten Änderungen. Die Schlüssel hält shared/helpTargets.ts;
          // der Ratchet tests/unit/test_help_targets.py prüft sie gegen screenTitles.ts.
          onNavigate={target => sprung('hilfe')(target.screen as AdminScreen)}
        />
      )}
      {pendingNav && (
        <UnsavedChangesDialog
          message="Auf dieser Seite gibt es Änderungen, die noch nicht gespeichert sind."
          // Manche Masken lassen sich von hier aus nicht sinnvoll speichern (offene
          // Rapport-Maske über dem Projekt-Detail) — dann bleiben Verwerfen/Zurück.
          allowSave={pendingNav.allowSave}
          onSave={savePendingNav}
          onDiscard={commitPendingNav}
          onCancel={() => { cancelPendingNav(); setDeepLinkTab(null) }}
        />
      )}
    </div>
  )
}
