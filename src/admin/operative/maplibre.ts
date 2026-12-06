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

export { maplibregl }
