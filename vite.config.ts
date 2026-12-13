/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { sourceBuildId } from './scripts/buildId.mjs'

// Custom-Domain-Setup → App auf Root. Jedes Ziel mit eigener Domain und
// eigenem VITE_API_URL, gebaut im jeweiligen Pages-Repo:
//   app.werkora.ch          (Repo Werkora-App)       — Prod
//   admin.werkora.ch        (Repo Werkora-Admin)     — Betreiber-Seite
//   app-staging.werkora.ch  (Repo Bau-App-Staging)
// app.beventures.ch (Repo Bau-App) ist seit 2026-10-07 abgeschaltet und baut
// nicht mehr — dort liegt nur noch scripts/old-origin-killer/.
// Falls je wieder ein Build ohne Custom Domain gefahren wird, --base im CI-Workflow setzen.
const BASE_PATH = '/'

// Eigene Wurzel-Konstante: die CommonJS-Variable dafuer gibt es in einem
// ESM-Modul nicht, und package.json steht auf type=module.
const PAKET_WURZEL = path.dirname(fileURLToPath(import.meta.url))

// Ein Repo, ein Paket, ZWEI Builds (docs/specs/admin-werkora-ch.md §6.1):
//   VITE_APP_TARGET unset  → Mandanten-App   (index.html → dist/)
//   VITE_APP_TARGET=admin  → Betreiber-Seite (admin.html → dist-admin/)
//
// Warum nicht ein Bundle mit Laufzeit-Weiche (`if (host === 'admin.…')`): das
// Admin-Bundle trüge Maplibre, Rapport-Erfassung, Offline-Store und Chat mit,
// das Mandanten-Bundle die Plattform-Screens — und der Service Worker zöge auf
// admin.werkora.ch die Monteur-Precache-Liste. Zwei Einträge kosten diese
// Bedingung und sparen das alles.
const IS_ADMIN = process.env.VITE_APP_TARGET === 'admin'
const ENTRY_HTML = IS_ADMIN ? 'admin.html' : 'index.html'
const OUT_DIR = IS_ADMIN ? 'dist-admin' : 'dist'

// Build-ID wird beim Build injiziert (index.html Platzhalter __BUILD_ID__).
// Dient als Nuclear-Kill-Switch: Wenn localStorage eine andere ID hält als
// das frisch geladene HTML, wird SW + Cache hart zurückgesetzt.
//
// Inhaltsbasiert, nicht die Uhrzeit (docs/specs/pwa-neuladen.md §3.3): mit
// `new Date()` war jeder Build ein neues sw.js und damit ein Reload auf jedem
// Gerät — auch nach einem reinen Test-Commit. VITE_BUILD_ID überstimmt für
// den Fall, dass jemand einen Neustart aller Clients erzwingen will.
const BUILD_ID = process.env.VITE_BUILD_ID || sourceBuildId(PAKET_WURZEL)

// Inline Kill-Switch — wird inline in index.html gerendert. Pfad-unabhängig
// (kein /Bau-App/-Prefix-Problem) und mit SHA-256-Hash in CSP whitelisted.
// Bewusst KEINE Referenz auf das __BUILD_ID__-Token, damit /g-Substitution den
// Skript-Body nicht verändert und der CSP-Hash stabil bleibt.
//
// Der Precache (`workbox-precache…`) bleibt verschont (docs/specs/pwa-neuladen.md
// §3.4): nach dem Update-Reload trägt das HTML schon die neue ID, der Kill-Switch
// lief also genau dann, wenn der NEUE Service Worker seinen Precache gerade
// gefüllt hatte — und löschte ihn. Die nächsten Starts luden ~3 MB aus dem Netz,
// ein Offline-Kaltstart scheiterte bis zur nächsten Installation. Alte
// Precache-Revisionen räumt Workbox selbst (cleanupOutdatedCaches).
const BOOT_KILL_SWITCH = `(function(){try{var m=document.querySelector('meta[name="app-build-id"]');var c=m&&m.getAttribute('content');if(!c||c.indexOf('_'+'_')===0)return;var K='app_build_id';var l=localStorage.getItem(K);if(l===c)return;localStorage.setItem(K,c);if(l!==null&&'caches'in window){caches.keys().then(function(n){n.forEach(function(x){if(x.indexOf('workbox-precache')!==0)caches.delete(x);});});}}catch(e){}})();`

// Zurück-Wächter. Muss INLINE laufen und nicht im Bundle: App.tsx setzt seinen
// Wächter-Eintrag erst in einem Effekt, also erst wenn ~2 MB JS geladen, geparst
// und gemountet sind. Auf dem Handy sind das Sekunden — und genau während des
// «Laden…»-Screens drückt ein ungeduldiger Monteur Zurück. Ohne Eintrag im
// Verlauf verlässt dieser Druck die App. Nachgemessen mit Playwright: vor dem
// Mount (history.length 3) rausgeflogen, nach dem Mount (5) gehalten.
//
// `location.href` inklusive Hash, nicht pathname+search: eine per
// Benachrichtigung geöffnete App liest ihre Nachricht aus `#notif=…`. Ein
// hash-loser Eintrag würde sie verschlucken.
//
// `werkoraBackGuard(false)` schaltet den Listener ab, sobald die App
// (src/rahmen/useZurueckKnopf.ts) ihren eigenen registriert hat — sonst pusht jeder Zurück-Druck zwei Einträge.
// Eigene IIFE, weil der Kill-Switch oben mehrere frühe `return`s hat.
const BOOT_BACK_GUARD = `(function(){try{history.pushState(null,'',location.href);var a=1;window.addEventListener('popstate',function(){if(a)history.pushState(null,'',location.href);});window.werkoraBackGuard=function(v){a=v?1:0;};}catch(e){}})();`

const BOOT_SCRIPT_BODY = BOOT_KILL_SWITCH + BOOT_BACK_GUARD
const BOOT_SCRIPT_HTML = `<script>${BOOT_SCRIPT_BODY}</script>`
const BOOT_SCRIPT_HASH = createHash('sha256').update(BOOT_SCRIPT_BODY).digest('base64')

// Strikte CSP nur im Production-Build — in Dev braucht Vite-HMR Inline-Scripts
// und 'unsafe-eval'. script-src whitelistet nur 'self' + den SHA-256-Hash des
// Inline-Boot-Skripts. Fonts sind selbst gehostet (src/fonts.css, Datenschutz-
// Spec M1) — die Google-Hosts stehen bewusst NICHT mehr in style-src/font-src,
// damit ein wieder eingeschleppter fonts.googleapis.com-Import im Prod-Build
// blockiert wird statt still IPs an Google zu senden.
// frame-ancestors fehlt hier mit Absicht: im <meta>-Tag ignoriert der Browser
// die Direktive. Als echter Header steht sie in public/_headers — wirksam erst
// auf Railway Websites, GitHub Pages setzt keine eigenen Header
// (docs/specs/frontend-hosting-railway-websites.md §5.3). Der X-Frame-Options-
// Header des Backends deckt nur die API-Antworten.
const CSP_META = `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'sha256-${BOOT_SCRIPT_HASH}'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https:; base-uri 'self'; form-action 'self'; object-src 'none'" />`

// GitHub Pages liefert am Wurzelpfad `index.html` aus. Rollup benennt seinen
// Einstieg aber nach der Quelldatei, also `admin.html` — die Seite wäre nur
// unter admin.werkora.ch/admin.html erreichbar und der Wurzelpfad ein 404.
// Deshalb nach dem Bundle umbenennen statt die Quelldatei index.html zu nennen:
// zwei Dateien gleichen Namens in einem Paket verwechselt man genau einmal.
//
// Daneben eine `404.html`: GitHub Pages liefert sie für jeden Pfad aus, den es
// nicht gibt. Die Admin-Seite lebt nur unter `/`, ihre Adressen stehen im Hash
// (`/#/t/gehlhaar/uebersicht`, src/adminSite/route.ts). Ein Link oder
// Lesezeichen mit Pfad davor (`/neu#/t/…`) funktioniert beim Klicken in der
// App, scheitert aber beim Neuladen — der Hash geht nie an den Server. Die
// Seite leitet auf `/` um und behält Query und Hash; steht man schon auf `/`,
// leitet sie nicht weiter (sonst Schleife, falls index.html selbst fehlt).
const ADMIN_404_HTML = `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><title>Werkora Admin</title>
<script>if(location.pathname!=='/')location.replace('/'+location.search+location.hash)</script>
</head><body><p>Diese Adresse gibt es nicht. <a href="/">Zur Startseite</a></p></body></html>
`

const renameAdminEntry = {
  name: 'rename-admin-entry',
  closeBundle() {
    if (!IS_ADMIN) return
    const von = path.resolve(PAKET_WURZEL, OUT_DIR, 'admin.html')
    const nach = path.resolve(PAKET_WURZEL, OUT_DIR, 'index.html')
    if (fs.existsSync(von)) fs.renameSync(von, nach)
    fs.writeFileSync(path.resolve(PAKET_WURZEL, OUT_DIR, '404.html'), ADMIN_404_HTML)
  },
}

export default defineConfig(({ command }) => ({
  base: BASE_PATH,
  build: {
    outDir: OUT_DIR,
    rollupOptions: {
      input: path.resolve(PAKET_WURZEL, ENTRY_HTML),
      // Nur Buchstaben und Ziffern im Datei-Hash. Der Standard (base64) bringt
      // auch «_» und «-»; Railway erkennt solche Namen nicht als gehasht und
      // liefert sie mit max-age=0 statt immutable aus (Befund P2,
      // docs/specs/frontend-hosting-railway-websites.md §7.3).
      output: { hashCharacters: 'base36' },
    },
  },
  plugins: [
    renameAdminEntry,
    {
      name: 'inject-build-meta',
      transformIndexHtml(html) {
        return html
          .replace(/__BUILD_ID__/g, BUILD_ID)
          .replace(/__CSP_META__/g, command === 'build' ? CSP_META : '')
          .replace(/__BOOT_SCRIPT__/g, BOOT_SCRIPT_HTML)
      },
    },
    react(),
    VitePWA({
      // 'prompt' statt 'autoUpdate' (docs/specs/pwa-neuladen.md §3.1): ein
      // neues sw.js wartet, bis src/api/registerSW.ts es übernehmen lässt —
      // beim Kaltstart, nach ≥ 30 min im Hintergrund oder im Leerlauf, nie
      // mitten in einem Rapport. `autoUpdate` lud bei jedem Fund sofort neu.
      // Ratchet: src/api/registerSW.test.ts.
      registerType: 'prompt',
      // Registrierung passiert explizit in src/api/registerSW.ts (nicht via
      // auto-injiziertem Script), damit wir bei jeder Rueckkehr in die App per
      // r.update() aktiv auf ein neues sw.js pruefen koennen. Sonst prueft eine
      // installierte PWA nur beim ~24h-Browser-Heartbeat → neue Deploys wurden
      // oft erst nach manuellem Cache-Reset sichtbar.
      injectRegister: false,
      // We manage manifest.json ourselves in public/
      manifest: false,
      workbox: {
        // Kein skipWaiting: der neue Service Worker wartet (siehe registerType).
        // Workbox hängt dafür einen SKIP_WAITING-Message-Handler an, den
        // `updateSW(true)` auslöst.
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        // Eigener Push-Handler je App — wird in den generierten Workbox-SW
        // eingebunden, ohne die Caching-Strategie unten zu ersetzen. Die
        // Betreiber-Seite empfängt seit 2026-10 die Support-Pushes
        // (docs/specs/support-antwort.md §13) und hat dafür einen eigenen
        // Handler: ihr Klick öffnet die Meldung, der der Mandanten-App zeigt
        // ein Banner.
        importScripts: IS_ADMIN ? ['admin-push-sw.js'] : ['push-sw.js'],
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // Der Default (2 MiB) ist eine stille Grenze: Ein Asset darüber wird
        // NICHT vorgecacht, Workbox bricht den Build ab — und liesse man es
        // durch, startete die App offline nicht mehr (das Haupt-Bundle fehlte
        // im Precache, docs/specs/offline-modus.md). Am 20261002 lag
        // index-*.js bei 2'094 kB, 2 kB unter der Grenze; der Autosave der
        // Projektmaske schob es darüber. 3 MiB ist Luft, kein Ziel — die
        // eigentliche Abhilfe ist Code-Splitting (Admin-Screens per lazy()),
        // dann sinkt das Bundle wieder deutlich unter 2 MiB.
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        // `public/` wird in BEIDE Builds kopiert, also läge der Push-Handler
        // der jeweils anderen App im Precache — eine Datei, die dort nie
        // ausgeführt wird (siehe importScripts oben). Ebenso das Manifest der
        // anderen App. Nicht falsch, aber toter Ballast und beim Nachlesen
        // irreführend.
        globIgnores: IS_ADMIN
          ? ['push-sw.js', 'manifest.json', '404.html']
          : ['admin-manifest.json', 'admin-push-sw.js'],
        // Kein API-Cache auf der Admin-Seite: sie zeigt Fehlerbestand,
        // Dienst-Status und die Konfiguration eines Mandanten — Antworten, bei
        // denen «vorhin» und «jetzt» nicht dasselbe sind. Die Mandanten-App
        // braucht den Cache als zweites Netz für den Monteur im Funkloch, der
        // Betreiber sitzt am Schreibtisch.
        runtimeCaching: IS_ADMIN ? [] : [
          {
            // Cache API responses with network-first strategy
            urlPattern: ({ url }) => url.pathname.startsWith('/pwa/'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-cache',
              networkTimeoutSeconds: 10,
              cacheableResponse: { statuses: [200] },
              // Grenzen statt unbegrenztem Wachstum (docs/specs/offline-modus.md §5).
              // Der Cache ist seit dem Lesepaket nur noch das zweite Netz — für
              // alles ausserhalb des Snapshots. Ohne Expiration wuchs er endlos
              // und alterte nie: eine Antwort von vor drei Monaten wurde offline
              // ausgeliefert, als wäre sie von heute.
              expiration: { maxEntries: 200, maxAgeSeconds: 7 * 24 * 3600 },
            },
          },
        ],
      },
    }),
  ],
  server: {
    // Proxy API calls to Railway backend during local dev
    proxy: {
      '/pwa': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
  // Vitest — happy-dom für localStorage + React-Rendering, gemeinsame Setup-Datei.
  // Der test-Block wird vom Prod-Build (vite build) ignoriert.
  //
  // happy-dom statt jsdom, weil der DOM-Aufbau pro Datei der grösste Posten der
  // Laufzeit ist (docs/specs/ci-pipeline.md §6). Pro Datei abweichend:
  // `// @vitest-environment node` für reine Logik-Tests, `… jsdom` dort, wo
  // happy-dom vom Standard abweicht (Begründung jeweils in der Datei).
  test: {
    globals: true,
    environment: 'happy-dom',
    setupFiles: './src/test/setup.ts',
    css: false,
    env: {
      // Zeitzone festnageln, und zwar auf die des Produkts — nicht auf UTC.
      //
      // Grund: Die CI läuft auf ubuntu-latest, also unter UTC. Jeder Entwickler
      // hier sitzt in der Schweiz. Ein Datumsfehler, der nur bei positivem
      // UTC-Versatz auftritt, ist damit in der CI unsichtbar und lokal rot —
      // genau umgekehrt zu dem, was ein Testlauf leisten soll. Passiert am
      // 2026-08-25 mit Wochenplan.test.tsx: zwölf Tests grün in der CI, alle
      // zwölf rot in Europe/Zurich.
      //
      // Europe/Zurich statt UTC, weil die App nur dort läuft: Zeiterfassung,
      // Wochenplan und ArG-Prüfungen rechnen in Schweizer Zeit. Ein Test unter
      // UTC prüft eine Umgebung, die es nicht gibt — inklusive Sommerzeit, die
      // UTC gar nicht kennt.
      TZ: 'Europe/Zurich',
    },
  },
}))
