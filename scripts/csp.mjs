// Content-Security-Policy der gebauten Seiten: mit wem darf die App reden?
//
// Eigenes Modul neben vite.config.ts, damit es testbar ist (csp.test.mjs); in die
// Build-ID geht es über buildId.mjs ein.
//
// script-src: nur 'self' plus der SHA-256-Hash des Inline-Boot-Skripts. Fonts sind selbst
// gehostet (src/fonts.css, Datenschutz-Spec M1) — die Google-Hosts stehen bewusst nicht in
// style-src/font-src, damit ein wieder eingeschleppter Import blockiert wird statt still
// IPs an Google zu senden.
//
// connect-src und img-src: bis 20261223 stand hier `https:` — jede Adresse der Welt. Käme
// je fremder Code oder ein Bild-Link aus einer Bot-Antwort auf die Seite, hätte er Daten
// überallhin schicken können (docs/specs/sicherheits-audit-2026-11.md §5.5.3).
//
// Ein neuer fremder Host gehört in diese Liste — sonst bleibt er im Build stumm
// blockiert, während er in Dev (ohne CSP) läuft.
//
// frame-ancestors fehlt mit Absicht: im <meta>-Tag ignoriert der Browser die Direktive.
// Als echter Header steht sie in public/_headers
// (docs/specs/frontend-hosting-railway-websites.md §5.3).

/** Adresssuche (api3) und Karte (vectortiles: Stil, Kacheln, Sprites, Schriften). */
const SWISSTOPO = 'https://*.geo.admin.ch'
/** Signierte Bild-Links aus dem Storage (Material, Wunsch, Meldung, Entwurf). Der Platzhalter,
 *  weil Staging und Produktion je ein eigenes Supabase-Projekt haben. */
const STORAGE = 'https://*.supabase.co'

/** `apiUrl` ist VITE_API_URL; leer heisst: Backend auf derselben Adresse. */
export function cspInhalt({ bootHash, apiUrl }) {
  const api = apiUrl ? [new URL(apiUrl).origin] : []
  const direktiven = {
    'default-src': ["'self'"],
    'script-src': ["'self'", `'sha256-${bootHash}'`],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:', ...api, STORAGE, SWISSTOPO],
    'font-src': ["'self'", 'data:'],
    'connect-src': ["'self'", ...api, SWISSTOPO],
    // blob: = der Beleg einer Lieferantenrechnung als PDF im Rahmen (KreditorBeleg.tsx);
    // ohne die Zeile gilt default-src, und der Rahmen bleibt leer.
    'frame-src': ["'self'", 'blob:'],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'object-src': ["'none'"],
  }
  return Object.entries(direktiven).map(([name, werte]) => `${name} ${werte.join(' ')}`).join('; ')
}
