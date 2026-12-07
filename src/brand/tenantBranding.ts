import { TenantInfo } from '../api/auth'
import { derivePalette, paletteCss } from './palette'

// Mandanten-Branding auf das Dokument anwenden (aufgerufen aus App.tsx).

/** Trägt das eingehängte Mandanten-Stylesheet, damit ein zweiter Aufruf
 *  ersetzt statt anzuhängen (loadBranding läuft bei jedem Login erneut). */
const BRANDING_STYLE_ID = 'werkora-tenant-branding'

/**
 * Mandantenfarbe anwenden — als Stylesheet, nicht als Inline-Style auf `<html>`.
 *
 * Der Unterschied ist nicht kosmetisch: Ein Inline-Style kennt genau einen
 * Wert, das Theme wechselt aber zur Laufzeit. Deshalb lief die Monteur-App im
 * dunklen Theme bisher mit der *hellen* Firmenfarbe — bei kräftigem Blau auf
 * dunklem Grund keine 3,4:1. Über `[data-theme]`-Regeln greift ohne weiteres
 * Zutun der jeweils passende Satz, auch beim Umschalten.
 *
 * Zweite Änderung: Der Satz enthält jetzt auch `--primary` & Co. Die Admin-App
 * hatte diese Token fest in `admin/tokens.css` stehen und ignorierte die
 * Mandantenfarbe komplett.
 */
export function applyTenantBranding(info: TenantInfo) {
  const palette = derivePalette(info.brand_color)
  const el = document.getElementById(BRANDING_STYLE_ID) ?? document.createElement('style')
  el.id = BRANDING_STYLE_ID
  el.textContent = paletteCss(palette)
  // Ans Ende von <head>: die gebündelten Stylesheets stehen davor, und bei
  // gleicher Spezifität gewinnt die spätere Regel.
  document.head.appendChild(el)
  applyThemeColor(palette.nav.surface)
}

/**
 * Der Balken über der App — die Titelleiste, die der Browser der installierten
 * PWA zeichnet (und am Handy die Statusleiste). Ihre Farbe ist NICHT CSS,
 * sondern `<meta name="theme-color">`; in index.html steht dort das Werkora-
 * Schwarz `#12161D`, weil die Seite vor dem Login noch keinen Mandanten kennt.
 *
 * Genau das hat irritiert: Über der blauen Mandantenleiste lag ein fast
 * schwarzer Streifen, der zu nichts auf dem Bildschirm gehörte und aussah, als
 * fehlte dort etwas. Sobald der Mandant geladen ist, bekommt die Leiste deshalb
 * seinen Ton — `nav.surface`, dieselbe dunkle Mandantenfläche, die auch das
 * «Mehr»-Blatt der Admin-App trägt (brand/palette.ts). Sie ist bewusst dunkel
 * und folgt dem Hell/Dunkel-Umschalter nicht: die Titelleiste ist Fensterrahmen,
 * kein Inhalt.
 *
 * Zurückgesetzt wird nichts — beim Abmelden bleibt der Mandant im Slug stehen,
 * und der nächste Login lädt dasselbe Branding.
 */
function applyThemeColor(color: string) {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (meta) meta.content = color
}
