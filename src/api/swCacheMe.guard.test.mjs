// @vitest-environment node
// Der Service Worker darf /pwa/me nie aus dem Cache beantworten: die Offline-Frist
// (startSnapshot.ts, docs/specs/sicherheits-audit-2026-11.md §5.3.2) zählt ab dem
// letzten /pwa/me, und eine Antwort aus dem Cache sähe wie eine frische aus.
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'

const quelle = readFileSync(
  resolve(dirname(fileURLToPath(import.meta.url)), '../../vite.config.ts'), 'utf8')

it('/pwa/me ist vom api-cache ausgenommen', () => {
  const muster = quelle.match(/urlPattern: (\(\{ url \}\) => .+),\n/)?.[1]
  expect(muster).toBeTruthy()
  const trifft = new Function(`return ${muster}`)()
  const url = pfad => ({ url: new URL(pfad, 'https://api.example') })
  expect(trifft(url('/pwa/me'))).toBe(false)
  expect(trifft(url('/pwa/projects'))).toBe(true)
})
