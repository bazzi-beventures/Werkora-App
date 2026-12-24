import { Suspense, lazy, useState } from 'react'
import type { BerichtType } from './screens/BerichtScreen'
// Der Admin-Bereich kommt als eigener Chunk erst, wenn jemand ihn öffnet (Charge O5,
// docs/specs/refactoring-wachstum.md §19): vorher lud jeder Monteur ihn beim Start mit.
// Seine drei globalen Stylesheets bleiben im Einstieg, an derselben Stelle der
// CSS-Reihenfolge wie bisher — die Mitarbeiter-App nutzt daraus Tokens (`--danger`)
// und Knöpfe (`admin-btn` im Zähl-Assistenten der Inventur). Offline fehlt nichts:
// der Service Worker cacht alle Chunks vor.
import './admin/tokens.css'
import './admin/admin.css'
import './admin/mobile.css'
const AdminApp = lazy(() => import('./admin/AdminApp'))
import { WerkoraMark } from './brand/WerkoraMark'
import HelpBubble from './shared/HelpBubble'
import { hasModule } from './api/modules'
import { brauchtBetreiberBestaetigung } from './auth/betreiberBestaetigung'
import { AppBanner } from './rahmen/AppBanner'
import { BueroSperre } from './rahmen/BueroSperre'
import { OfflineFristScreen } from './rahmen/OfflineFristScreen'
import { MitarbeiterScreens } from './rahmen/MitarbeiterScreens'
import { gespeicherterTenantSlug } from './rahmen/gespeicherteIdentitaet'
import { hilfeBlase, zurueckAufHome } from './rahmen/screenRegeln'
import { useMandantBranding } from './rahmen/useMandantBranding'
import { useNavigation } from './rahmen/useNavigation'
import { useNetzStatus } from './rahmen/useNetzStatus'
import { usePushMeldungen } from './rahmen/usePushMeldungen'
import { useRapportWege } from './rahmen/useRapportWege'
import { useSitzung } from './rahmen/useSitzung'
import { useZaehlSprung } from './rahmen/useZaehlSprung'
import { useZurueckKnopf } from './rahmen/useZurueckKnopf'

// Die Hülle der App: Zustand in Hooks unter rahmen/, die Weiche der
// Mitarbeiter-Masken in rahmen/MitarbeiterScreens.tsx, die reinen Regeln (wer
// welche Maske sehen darf, wann die Hilfe-Blase steht) in rahmen/screenRegeln.ts.
// Hier bleiben die Reihenfolge der Hooks, der Ladebildschirm und der nachgeladene
// Admin-Bereich (Charge U Punkt 3, tech-schulden-2026-12.md §6).

// Steht wörtlich hier und ohne `export` davor: tests/unit/test_help_targets.py liest
// die Masken aus genau dieser Zeile.
type Screen = 'loading' | 'login' | 'pin' | 'consent' | 'home' | 'rapport' | 'rapportOffline' | 'arbeitszeit' | 'profile' | 'bericht' | 'projekte' | 'offerten' | 'projektEntwurf' | 'admin' | 'absenzen' | 'inventur' | 'roadmap' | 'news' | 'ferienantraege' | 'lieferschein' | 'meinFahrzeug' | 'fehltMeldung'
export type { Screen }

export default function App() {
  // Reihenfolge mit Absicht, und ALLE Hooks vor dem ersten return (Fehler #310,
  // App.boot.test.tsx): das Farbschema vor dem Kaltstart (beide schreiben ins
  // DOM), die Deep-Links vor dem ersten pushState (useNavigation.ts).
  const nav = useNavigation()
  const branding = useMandantBranding()
  const sitzung = useSitzung(nav, branding)
  const { user } = sitzung
  const isOffline = useNetzStatus(user)
  const { pushMsg, schliessePush } = usePushMeldungen()
  const zaehlung = useZaehlSprung(user, nav)
  const rapport = useRapportWege(user, nav)
  useZurueckKnopf(nav, rapport.leaveRapport)
  const [berichtType, setBerichtType] = useState<BerichtType>('monthly')

  const { screen, go, resetTo } = nav
  const { effectiveLogo, tenantName, canton } = branding
  const banner = (
    <AppBanner
      isOffline={isOffline}
      sitzungAbgelaufen={sitzung.authExpiredAt !== null}
      pushMsg={pushMsg}
      onPushSchliessen={schliessePush}
    />
  )

  if (screen === 'loading') {
    return (
      <>
        {banner}
        <div className="loading-screen">
          <div className="loading-logo">
            <WerkoraMark title="Werkora" />
          </div>
          <p className="loading-text">Laden…</p>
        </div>
      </>
    )
  }

  // Modul-Wächter: ein Screen, der einen sofort wieder hinauswirft, landet nicht
  // im Verlauf (resetTo statt go) — sonst führte Zurück in eine Schleife.
  if (zurueckAufHome(screen, user, rapport.offlineRapportProject)) { resetTo('home'); return null }

  // Zu lange ohne Netz: keine gespeicherten Daten mehr, nur noch stempeln.
  const gesperrt = sitzung.offlineGesperrt && user !== null && screen !== 'arbeitszeit'

  const zumStempeln = hasModule(user, 'timekeeping') ? () => go('arbeitszeit') : undefined

  const inner = gesperrt ? (
    <OfflineFristScreen
      onPruefen={sitzung.nochmalsPruefen}
      onStempeln={zumStempeln}
    />
  ) : screen === 'admin' && user && !brauchtBetreiberBestaetigung(user) ? (
    <Suspense fallback={<div className="loading-screen"><p className="loading-text">Laden…</p></div>}>
      <AdminApp
        user={user}
        logoUrl={effectiveLogo}
        tenantName={tenantName || gespeicherterTenantSlug()}
        canton={canton}
        onLoggedOut={sitzung.goToAuth}
        onSwitchToUser={() => go('home')}
      />
    </Suspense>
  ) : (
    <MitarbeiterScreens
      screen={screen}
      user={user}
      logoUrl={effectiveLogo}
      tenantName={tenantName}
      canton={canton}
      go={go}
      sitzung={sitzung}
      rapport={rapport}
      berichtType={berichtType}
      onBerichtType={setBerichtType}
      inventurCountId={zaehlung.inventurCountId}
      onZaehlungGeoeffnet={zaehlung.zaehlungGeoeffnet}
    />
  )

  const blase = hilfeBlase(user, screen)
  const showHelpBubble = !sitzung.offlineGesperrt && (blase.showHelp || blase.showSupport || blase.showWiki || blase.showWishes)

  return (
    <>
      {banner}
      {inner}
      {sitzung.bueroGesperrt && user && screen !== 'arbeitszeit' && (
        <BueroSperre
          user={user}
          onOffen={() => sitzung.oeffneBueroSperre(user.authorized_user_id)}
          onAbgemeldet={sitzung.goToAuth}
          onStempeln={zumStempeln}
        />
      )}
      {showHelpBubble && (
        <HelpBubble
          columnMaxWidth={480}
          {...blase}
          onOpenRoadmap={() => go('roadmap')}
          tenantName={tenantName}
          route={screen}
          appContext="pwa"
          user={user}
          // Die Schlüssel hält shared/helpTargets.ts; der Ratchet
          // tests/unit/test_help_targets.py prüft sie gegen `type Screen`.
          onNavigate={target => go(target.screen as Screen)}
        />
      )}
    </>
  )
}
