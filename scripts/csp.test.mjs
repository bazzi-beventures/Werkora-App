// @vitest-environment node
import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { cspInhalt } from './csp.mjs'

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src')

function werte(csp, direktive) {
  const teil = csp.split('; ').find(d => d.startsWith(`${direktive} `))
  return teil ? teil.split(' ').slice(1) : null
}

/** Passt der Host auf eine Quelle? (nur `https://host` und `https://*.host`) */
function erlaubt(quellen, host) {
  return quellen.some(q => q === `https://${host}`
    || (q.startsWith('https://*.') && host.endsWith(q.slice('https://*'.length))))
}

function quellen(ordner) {
  return fs.readdirSync(ordner, { withFileTypes: true }).flatMap(e => {
    const voll = path.join(ordner, e.name)
    if (e.isDirectory()) return quellen(voll)
    return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [voll] : []
  })
}

describe('Content-Security-Policy', () => {
  const csp = cspInhalt({ bootHash: 'abc=', apiUrl: 'https://api.werkora.ch/' })

  it('lässt keine beliebige Adresse zu', () => {
    for (const teil of csp.split('; ')) {
      const [, ...quellen] = teil.split(' ')
      expect(quellen, teil).not.toContain('https:')
      expect(quellen, teil).not.toContain('*')
    }
  })

  it('erlaubt API, Karte und Storage-Bilder', () => {
    expect(werte(csp, 'connect-src')).toEqual(["'self'", 'https://api.werkora.ch', 'https://*.geo.admin.ch'])
    expect(werte(csp, 'img-src')).toEqual(
      ["'self'", 'data:', 'blob:', 'https://api.werkora.ch', 'https://*.supabase.co', 'https://*.geo.admin.ch'])
    expect(werte(csp, 'frame-src')).toEqual(["'self'", 'blob:'])
    expect(werte(csp, 'script-src')).toEqual(["'self'", "'sha256-abc='"])
  })

  it('nimmt von VITE_API_URL nur den Ursprung, und ohne Wert nur die eigene Adresse', () => {
    const mitPfad = cspInhalt({ bootHash: 'x', apiUrl: 'http://localhost:8000/pfad?x=1' })
    expect(werte(mitPfad, 'connect-src')).toContain('http://localhost:8000')
    expect(werte(cspInhalt({ bootHash: 'x', apiUrl: '' }), 'connect-src')).toEqual(["'self'", 'https://*.geo.admin.ch'])
  })

  // Wer einen neuen fremden Host anspricht, merkt es in Dev nicht (keine CSP) und im
  // Build erst am Gerät. Navigationen (window.open, href) betrifft die CSP nicht.
  it('kennt jeden fremden Host, der im Quelltext steht', () => {
    const NUR_NAVIGATION = new Set(['www.google.com', 'app.werkora.ch', 'admin.werkora.ch', 'www.werkora.ch'])
    const connect = werte(csp, 'connect-src')
    const fehlend = new Set()
    for (const datei of quellen(SRC)) {
      for (const zeile of fs.readFileSync(datei, 'utf8').split('\n')) {
        if (/^\s*(\/\/|\*|\/\*)/.test(zeile)) continue
        for (const [, host] of zeile.matchAll(/['"`]https:\/\/([a-z0-9.-]+\.[a-z]{2,})/g)) {
          if (!NUR_NAVIGATION.has(host) && !erlaubt(connect, host)) fehlend.add(`${path.relative(SRC, datei)}: ${host}`)
        }
      }
    }
    expect([...fehlend]).toEqual([])
  })
})
