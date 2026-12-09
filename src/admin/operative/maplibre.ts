// MapLibre für die Admin-Karten (Auftragskarte, Hagel-Dispo) — mit Worker-URL.
//
// Seit MapLibre 6 steckt der Worker nicht mehr im Bundle, sondern liegt als
// eigene Datei daneben (`maplibre-gl-worker.mjs`). Die Bibliothek sucht sie per
// `new URL('./maplibre-gl-worker.mjs', import.meta.url)` — einen Pfad mit
// Variable, den Vite nicht erkennt und deshalb nicht mitkopiert. Im Build fragt
// die Karte dann `/assets/maplibre-gl-worker.mjs` an, bekommt 404 und meldet
// «Worker failed to load» — die Oberfläche zeigt «Karte konnte nicht geladen
// werden». Im Dev-Server fällt das nicht auf, dort liegt die Datei unter
// node_modules.
//
// `?url` lässt Vite die Datei als Asset ausgeben; `setWorkerUrl` muss vor der
// ersten `new Map()` laufen, darum geschieht es hier beim Import. Der Worker
// kommt vom eigenen Origin, die CSP (`script-src 'self'`) lässt ihn zu.
//
// Darum importieren die Karten MapLibre nur über diese Datei — das prüft
// maplibre.guard.test.mjs.
import * as maplibregl from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'

maplibregl.setWorkerUrl(workerUrl)

// Hintergrund beider Admin-Karten: swisstopo «Light Base Map». Der frühere Stil
// `ch.swisstopo.leichte-basiskarte-grey.vt` ist abgeschaltet und liefert 404
// (swisstopo hat die alten «leichte-basiskarte»-Stile 2025 entfernt; aktuelle
// Liste: docs.geo.admin.ch → Vector Tiles). Eine Stelle für beide Karten,
// damit ein nächster Wechsel nicht wieder nur eine trifft.
export const SWISSTOPO_STYLE =
  'https://vectortiles.geo.admin.ch/styles/ch.swisstopo.lightbasemap.vt/style.json'

/** Worker der Kartenbibliothek vorab starten (kartenVorladen.ts): sonst startet
 *  MapLibre sie erst mit der ersten Karte, und das Worker-Skript (150 KB gzip) liegt
 *  dann im kritischen Pfad. Fehler sind egal — dann startet die Karte sie selbst. */
export function vorwaermen(): void {
  // Ohne Worker (Testumgebung, sehr alter Browser) wirft MapLibre asynchron — am
  // try vorbei. Dann gar nicht erst anfangen; die Karte meldet das beim Öffnen selbst.
  if (typeof Worker === 'undefined') return
  try {
    maplibregl.prewarm()
  } catch { /* kein Worker verfügbar — die Karte meldet das selbst */ }
}

export { maplibregl }
