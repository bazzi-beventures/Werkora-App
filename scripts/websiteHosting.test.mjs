// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { pruefeAdminBuild } from './pruefe-admin-build.mjs'

// Repo-Seite des Hostings auf Railway Websites
// (docs/specs/frontend-hosting-railway-websites.md §5). Die Dateien wirken erst
// beim Deploy auf Railway — ohne diese Tests fiele ein Fehler erst auf, wenn
// eine Site schon ausgeliefert wird.

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const REPO = path.resolve(APP, '..')
const lies = rel => fs.readFileSync(path.resolve(APP, rel), 'utf8')

/** `_headers` im Netlify-Format: Pfad-Zeile, darunter eingerückte `Name: Wert`. */
function parseHeaders(text) {
  const regeln = []
  for (const zeile of text.split('\n')) {
    if (!zeile.trim() || zeile.trimStart().startsWith('#')) continue
    if (/^\s/.test(zeile)) {
      const i = zeile.indexOf(':')
      regeln.at(-1).header[zeile.slice(0, i).trim().toLowerCase()] = zeile.slice(i + 1).trim()
    } else {
      regeln.push({ pfad: zeile.trim(), header: {} })
    }
  }
  return regeln
}

describe('public/_headers', () => {
  const regeln = parseHeaders(lies('public/_headers'))
  const alle = regeln.find(r => r.pfad === '/*')

  it('verbietet das Einbetten der App (Sicherheits-Audit 2026-11 §2.7)', () => {
    expect(alle?.header['content-security-policy']).toBe("frame-ancestors 'none'")
    expect(alle?.header['x-frame-options']).toBe('DENY')
    expect(alle?.header['x-content-type-options']).toBe('nosniff')
  })

  it('setzt kein Cache-Control — Railways Standard revalidiert sw.js bei jedem Laden', () => {
    // Eine eigene Regel könnte den Service Worker nur länger cachen als heute;
    // dann hängen Geräte auf altem Stand (docs/specs/pwa-neuladen.md).
    for (const r of regeln) expect(Object.keys(r.header), r.pfad).not.toContain('cache-control')
  })

  it('setzt kein HSTS — der eine Header, der sich nicht zurücknehmen lässt', () => {
    for (const r of regeln) expect(Object.keys(r.header), r.pfad).not.toContain('strict-transport-security')
  })

  it('landet nicht im Precache (globPatterns erfassen Dateien ohne Endung nicht)', () => {
    expect(lies('vite.config.ts')).toMatch(/globPatterns: \['\*\*\/\*\.\{js,css,html,ico,png,svg,woff2\}'\]/)
  })
})

describe('Staticfile', () => {
  it('schaltet Railpacks SPA-Fallback ab — unbekannter Pfad bleibt 404 wie auf Pages', () => {
    const werte = lies('Staticfile').split('\n').filter(z => z.trim() && !z.startsWith('#'))
    expect(werte).toEqual(['index_fallback: false'])
  })
})

describe('Node-Version', () => {
  it('.nvmrc ist die einzige Quelle — die Workflows lesen sie, statt eine eigene zu nennen', () => {
    expect(lies('.nvmrc').trim()).toMatch(/^\d+$/)
    for (const wf of ['ci.yml', 'deploy-staging-pwa.yml']) {
      const text = fs.readFileSync(path.join(REPO, '.github/workflows', wf), 'utf8')
      expect(text, wf).not.toMatch(/node-version:/)
      expect(text, wf).toMatch(/node-version-file: bau-app\/\.nvmrc/)
    }
  })
})

describe('pruefeAdminBuild', () => {
  let dir
  const schreibe = (name, inhalt) => fs.writeFileSync(path.join(dir, name), inhalt)
  const ADMIN_INDEX = '<title>Werkora Admin</title><link rel="manifest" href="/admin-manifest.json">'
  const ADMIN_404 = "<script>if(location.pathname!=='/')location.replace('/')</script>"

  beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'admin-build-')) })
  afterEach(() => { fs.rmSync(dir, { recursive: true, force: true }) })

  it('lässt einen echten Admin-Build durch', () => {
    schreibe('index.html', ADMIN_INDEX)
    schreibe('404.html', ADMIN_404)
    expect(pruefeAdminBuild(dir)).toEqual([])
  })

  it('erkennt die Mandanten-App unter dem Admin-Namen', () => {
    schreibe('index.html', '<title>Werkora</title><link rel="manifest" href="/manifest.json">')
    schreibe('404.html', ADMIN_404)
    expect(pruefeAdminBuild(dir)).toHaveLength(2)
  })

  it('erkennt ein nicht umbenanntes admin.html und eine fehlende 404.html', () => {
    schreibe('admin.html', ADMIN_INDEX)
    const befunde = pruefeAdminBuild(dir)
    expect(befunde.some(b => b.includes('index.html fehlt'))).toBe(true)
    expect(befunde.some(b => b.includes('admin.html'))).toBe(true)
    expect(befunde.some(b => b.includes('404.html'))).toBe(true)
  })
})
