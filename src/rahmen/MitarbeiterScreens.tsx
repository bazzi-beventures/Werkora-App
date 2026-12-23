// Die Weiche der Mitarbeiter-App: welche Maske zum aktuellen Screen gehört.
// Aus App.tsx gezogen (Charge U Punkt 3).
//
// Bewusst OHNE Hooks und ohne eigenen Zustand: aller Zustand liegt in den Hooks,
// die App.tsx vor ihren frühen Returns aufruft (Fehler #310, siehe
// App.boot.test.tsx). Die Modul-Wächter («diese Maske nicht → Hauptmaske») prüft
// App.tsx vorher über screenRegeln.zurueckAufHome — hier kommt nur an, was
// gezeigt werden darf. Der Admin-Bereich ist nicht hier: er wird in App.tsx per
// lazy() nachgeladen (einstieg.guard.test.mjs).
import type { UserInfo } from '../api/auth'
import { hasModule, rapportBotAn, rapportFormularOffen } from '../api/modules'
import BetreiberMfaHinweis from '../auth/BetreiberMfaHinweis'
import { brauchtBetreiberBestaetigung } from '../auth/betreiberBestaetigung'
import ConsentScreen from '../auth/ConsentScreen'
import LoginScreen from '../auth/LoginScreen'
import PinScreen from '../auth/PinScreen'
import ChatScreen from '../chat/ChatScreen'
import { FehltKachel } from '../fehlt/FehltKachel'
import FehltMeldungScreen from '../fehlt/FehltMeldungScreen'
import { MeinFahrzeugKachel } from '../indirectMaterials/MeinFahrzeugKachel'
import MeinFahrzeugScreen from '../indirectMaterials/MeinFahrzeugScreen'
import { meinFahrzeugMoeglich } from '../indirectMaterials/useMeinFahrzeug'
import InventurScreen from '../inventur/InventurScreen'
import AbsenzenScreen from '../screens/AbsenzenScreen'
import ArbeitsZeitScreen from '../screens/ArbeitsZeitScreen'
import BerichtScreen, { type BerichtType } from '../screens/BerichtScreen'
import FerienantraegeScreen from '../screens/FerienantraegeScreen'
import HomeScreen from '../screens/HomeScreen'
import LieferscheinScreen from '../screens/LieferscheinScreen'
import NewsScreen from '../screens/NewsScreen'
import OffertenScreen from '../screens/OffertenScreen'
import ProfileScreen from '../screens/ProfileScreen'
import ProjektEntwurfScreen from '../screens/ProjektEntwurfScreen'
import ProjekteScreen from '../screens/ProjekteScreen'
import RoadmapScreen from '../screens/RoadmapScreen'
import OfflineRapportScreen from '../screens/rapportOffline/OfflineRapportScreen'
import { isAdminRole } from '../shared/roles'
import type { Screen } from '../App'
import { gespeicherterTenantSlug } from './gespeicherteIdentitaet'
import { showFerienantraege } from './screenRegeln'
import type { RapportWege } from './useRapportWege'
import type { Sitzung } from './useSitzung'

interface Props {
  screen: Screen
  user: UserInfo | null
  logoUrl: string
  tenantName: string
  canton: string
  go: (next: Screen) => void
  sitzung: Sitzung
  rapport: RapportWege
  berichtType: BerichtType
  onBerichtType: (type: BerichtType) => void
  inventurCountId: string | null
  onZaehlungGeoeffnet: () => void
}

export function MitarbeiterScreens({
  screen, user, logoUrl, tenantName, canton, go, sitzung, rapport,
  berichtType, onBerichtType, inventurCountId, onZaehlungGeoeffnet,
}: Props) {
  const { goToAuth } = sitzung

  if (screen === 'pin') {
    return <PinScreen logoUrl={logoUrl} tenantName={tenantName} onLoggedIn={sitzung.angemeldet} />
  }
  if (screen === 'login') {
    return <LoginScreen logoUrl={logoUrl} onLoggedIn={sitzung.angemeldet} />
  }
  if (brauchtBetreiberBestaetigung(user)) {
    // Nur Betreiber-Konten mit MFA-Pflicht nach einem Passwort-Login
    // (docs/specs/betreiber-mfa.md §6.10) — der Server lässt sie sonst nirgends hin.
    return <BetreiberMfaHinweis logoUrl={logoUrl} onAbgemeldet={sitzung.mfaAbgemeldet} />
  }
  if (!user) return null

  switch (screen) {
    case 'consent':
      return (
        <ConsentScreen
          logoUrl={logoUrl}
          displayName={user.display_name}
          user={user}
          onAccepted={() => sitzung.zugestimmt(user)}
        />
      )
    case 'home':
      return (
        <HomeScreen
          displayName={user.display_name}
          logoUrl={logoUrl}
          role={user.role}
          enabledModules={user.enabled_modules ?? []}
          onNavRapport={() => go('rapport')}
          onNavArbeitszeit={() => go('arbeitszeit')}
          onNavProjekte={() => go('projekte')}
          onNavOfferten={() => go('offerten')}
          onNavProjektEntwurf={() => go('projektEntwurf')}
          onNavProfile={() => go('profile')}
          onLoggedOut={goToAuth}
          onSwitchToAdmin={isAdminRole(user.role) ? () => go('admin') : undefined}
          inventur={user.inventur_offen ?? null}
          onNavInventur={() => go('inventur')}
          meinFahrzeug={meinFahrzeugMoeglich(user)
            ? <MeinFahrzeugKachel user={user} onOpen={() => go('meinFahrzeug')} />
            : null}
          onNavFerienantraege={showFerienantraege(user) ? () => go('ferienantraege') : undefined}
          onNavLieferschein={hasModule(user, 'lieferschein_erfassung') ? () => go('lieferschein') : undefined}
          fehltMeldung={hasModule(user, 'fehlt_meldung') ? <FehltKachel onOpen={() => go('fehltMeldung')} /> : null}
          lieferscheinZuerst={(user.permissions ?? []).includes('wareneingang')}
        />
      )
    case 'lieferschein':
      return (
        <LieferscheinScreen
          userId={user.authorized_user_id}
          logoUrl={logoUrl}
          onBack={() => go('home')}
          onLoggedOut={goToAuth}
        />
      )
    case 'fehltMeldung':
      return <FehltMeldungScreen key={user.authorized_user_id} user={user} onBack={() => go('home')} />
    case 'ferienantraege':
      return (
        <FerienantraegeScreen
          logoUrl={logoUrl}
          canton={canton}
          onBack={() => go('home')}
          onLoggedOut={goToAuth}
        />
      )
    case 'meinFahrzeug':
      return <MeinFahrzeugScreen user={user} onBack={() => go('home')} />
    case 'inventur':
      return (
        <InventurScreen
          onBack={() => go('home')}
          initialCountId={inventurCountId}
          onInitialConsumed={onZaehlungGeoeffnet}
        />
      )
    case 'profile':
      return (
        <ProfileScreen
          userId={user.authorized_user_id}
          displayName={user.display_name}
          email={user.email}
          role={user.role}
          tenantName={tenantName || gespeicherterTenantSlug()}
          logoUrl={logoUrl}
          onBack={() => go('home')}
          onLoggedOut={goToAuth}
          onOpenRoadmap={
            hasModule(user, 'feature_requests') && user.role !== 'user_light'
              ? () => go('roadmap')
              : undefined
          }
          onOpenNews={hasModule(user, 'newsletter') ? () => go('news') : undefined}
        />
      )
    case 'roadmap':
      return (
        <RoadmapScreen
          userId={user.authorized_user_id}
          role={user.role}
          logoUrl={logoUrl}
          onBack={() => go('home')}
        />
      )
    case 'news':
      return <NewsScreen logoUrl={logoUrl} onBack={() => go('profile')} onZiel={go} />
    case 'rapport':
      return (
        <ChatScreen
          displayName={user.display_name}
          user={user}
          logoUrl={logoUrl}
          activeNav="rapport"
          initialMessage={rapport.rapportInitialMessage}
          initialProject={rapport.rapportInitialProject}
          initialProjectId={rapport.rapportInitialProjectId}
          onInitialMessageConsumed={rapport.startnachrichtVerbraucht}
          // Ausweg aus dem Chat, wenn nichts durchkommt (Spec §4.5.2). Ohne
          // Feature kein Handler — dann erscheint der Hinweis gar nicht.
          onSwitchToOfflineRapport={rapportFormularOffen(user) ? rapport.chatInsFormular : undefined}
          // Jeder Ausgang läuft durch die Rückfrage (leaveRapport). onLoggedOut NICHT:
          // das ist kein Weggehen, sondern die abgelaufene Sitzung (401) — dort gibt es
          // nichts mehr zu entscheiden, und der Entwurf überlebt den Login ohnehin.
          onNavHome={() => rapport.leaveRapport(() => go('home'))}
          onNavArbeitszeit={() => rapport.leaveRapport(() => go('arbeitszeit'))}
          onNavProjekte={() => rapport.leaveRapport(() => go('projekte'))}
          onNavProfile={() => rapport.leaveRapport(() => go('profile'))}
          onLoggedOut={goToAuth}
        />
      )
    case 'rapportOffline': {
      const project = rapport.offlineRapportProject
      if (!project) return null
      return (
        <OfflineRapportScreen
          user={user}
          project={project}
          tenantName={tenantName}
          logoUrl={logoUrl}
          resume={rapport.offlineRapportResume}
          onBack={() => rapport.formularVerlassen(project)}
          onQueued={() => rapport.formularVerlassen(project)}
        />
      )
    }
    case 'arbeitszeit':
      return (
        <ArbeitsZeitScreen
          key={user.authorized_user_id}
          displayName={user.display_name}
          logoUrl={logoUrl}
          role={user.role}
          user={user}
          onNavHome={() => go('home')}
          onNavProjekte={() => go('projekte')}
          onNavProfile={() => go('profile')}
          onLoggedOut={goToAuth}
          onOpenBericht={(type) => { onBerichtType(type); go('bericht') }}
          onNavAbsenzen={() => go('absenzen')}
        />
      )
    case 'absenzen':
      return (
        <AbsenzenScreen
          logoUrl={logoUrl}
          canton={canton}
          ferienplanung={hasModule(user, 'ferienplanung')}
          onBack={() => go('arbeitszeit')}
          onNavHome={() => go('home')}
          onNavProfile={() => go('profile')}
          onLoggedOut={goToAuth}
        />
      )
    case 'projekte':
      return (
        <ProjekteScreen
          logoUrl={logoUrl}
          user={user}
          onNavHome={() => go('home')}
          openProjectId={rapport.projekteOpenId}
          onProjectOpened={rapport.projektGeoeffnet}
          // Rapport-Bot ausgeschaltet (Not-Aus, rapport-bot-guardrails §4.7): direkt ins Formular.
          onStartRapport={(project) => rapportBotAn(user) ? void rapport.startRapport(project) : rapport.openRapportFormular(project)}
          onStartOfflineRapport={rapport.openRapportFormular}
          onEditOfflineRapport={rapport.formularFortsetzen}
          onNavArbeitszeit={() => go('arbeitszeit')}
          onNavProfile={() => go('profile')}
          onLoggedOut={goToAuth}
        />
      )
    case 'offerten':
      return (
        <OffertenScreen
          logoUrl={logoUrl}
          onNavHome={() => go('home')}
          onNavArbeitszeit={() => go('arbeitszeit')}
          onNavProjekte={() => go('projekte')}
          onNavProfile={() => go('profile')}
          onLoggedOut={goToAuth}
        />
      )
    case 'projektEntwurf':
      return <ProjektEntwurfScreen key={user.authorized_user_id} userId={user.authorized_user_id} logoUrl={logoUrl} onNavHome={() => go('home')} onLoggedOut={goToAuth} />
    case 'bericht':
      return (
        <BerichtScreen
          berichtType={berichtType}
          logoUrl={logoUrl}
          user={user}
          onBack={() => go('arbeitszeit')}
          onNavHome={() => go('home')}
          onNavProfile={() => go('profile')}
          onLoggedOut={goToAuth}
        />
      )
    default:
      return null
  }
}
