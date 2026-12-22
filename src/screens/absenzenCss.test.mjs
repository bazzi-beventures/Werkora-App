import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it, expect } from 'vitest'

// Gegenstück zu AbsenzenScreen.rollbereich.test.tsx: der gemeinsame Rollbereich wirkt
// nur, solange die Listen darin nicht wieder selbst rollen.
const css = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'absenzen.css'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')

describe('absenzen.css', () => {
  it('rollt nur im gemeinsamen Bereich', () => {
    expect(css).toMatch(/\.absenzen-scroll \{[^}]*overflow-y: auto/)
    expect(css).toMatch(/\.absenzen-scroll > \.menu-list,\s*\.absenzen-scroll > \.bericht-scroll \{ overflow: visible; \}/)
  })

  it('hält die Felder in der Karte', () => {
    expect(css).toMatch(/\.absenzen-scroll \.corr-input \{ min-width: 0; \}/)
  })
})
