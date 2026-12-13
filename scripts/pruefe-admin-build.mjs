// Prüft, dass dist-admin/ wirklich die Betreiber-Seite enthält.
//
// VITE_APP_TARGET=admin zu vergessen heisst, dass unter admin.werkora.ch die
// Mandanten-App landet — und zwar ohne dass irgendetwas rot wird
// (docs/specs/admin-werkora-ch.md §12). Bis 2026-12 stand diese Probe als
// grep-Zeilen in ci.yml und deploy-staging-pwa.yml; jetzt läuft sie auch im
// Build-Kommando der Railway-Dienste (`npm run build:website:admin`,
// docs/specs/frontend-hosting-railway-websites.md §5.2) — eine Quelle für alle.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** Liste der Befunde; leer heisst: der Build ist die Betreiber-Seite. */
export function pruefeAdminBuild(dir) {
  const lies = name => {
    const p = path.join(dir, name)
    return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null
  }
  const befunde = []
  const index = lies('index.html')
  if (index === null) {
    befunde.push('index.html fehlt (admin.html nicht umbenannt?)')
  } else {
    if (!index.includes('<title>Werkora Admin</title>')) befunde.push('index.html ist nicht die Betreiber-Seite (Titel)')
    if (!index.includes('admin-manifest.json')) befunde.push('index.html verweist nicht auf admin-manifest.json')
  }
  if (fs.existsSync(path.join(dir, 'admin.html'))) befunde.push('admin.html liegt noch da — muss zu index.html umbenannt sein')
  // Unbekannte Pfade (/neu#/t/…) leiten auf / um, Hash bleibt.
  if (!(lies('404.html') ?? '').includes('location.replace')) befunde.push('404.html fehlt oder leitet nicht auf / um')
  return befunde
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = path.resolve(process.argv[2] ?? 'dist-admin')
  const befunde = pruefeAdminBuild(dir)
  if (befunde.length) {
    console.error(`Admin-Build in ${dir} ist nicht die Betreiber-Seite:\n- ${befunde.join('\n- ')}`)
    process.exit(1)
  }
  console.log(`Admin-Build in ${dir}: Betreiber-Seite ✓`)
}
