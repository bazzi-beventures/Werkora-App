/**
 * Umzug der Warteschlangen vom Gerät auf das Konto (Storage v26 → v27) und die
 * Einträge, die sich dabei keinem Konto zuordnen liessen —
 * docs/specs/sicherheits-audit-2026-11.md §5.3.4.
 *
 * Im alten Format steht kein Besitzer. Kennt das Gerät genau EIN Konto (das eigene
 * Handy, also fast immer), gehören sie ihm. Sonst wird nichts gebucht: ein Stempel
 * auf dem falschen Lohnkonto ist schlimmer als einer, den jemand nachträgt. Damit er
 * nicht still verschwindet, zeigt `HerrenloseHinweis` ihn an.
 */
import { OFFLINE_PACKAGE_PREFIX } from '../api/offlineStore'
import { SCHLANGE, ladeSchlange, leseListe, speichereSchlange } from '../api/nutzerSchlange'
import { START_SNAPSHOT_PREFIX } from '../api/startSnapshot'
import { SK } from '../api/storageKeys'
import type { QueuedAction } from '../api/zeitQueue'

export const HERRENLOS_KEY = 'offline-herrenlos'
const HERRENLOS_TAGE = 14

export type HerrenloseArt = 'stempel' | 'entwuerfe'

interface Herrenlos {
  am: string
  stempel: QueuedAction[]
  /** Nur die Titel: Kundenname und Telefon sollen nicht auf dem Gerät liegen bleiben. */
  entwuerfe: string[]
  /** `<art>:<userId>` der Konten, die den Hinweis weggetippt haben. */
  ausgeblendet: string[]
}

// Der letzte ist der wichtigste: Snapshot und Lesepaket räumt das Abmelden weg,
// `zuletzt-projekte:` bleibt — so zählt auch mit, wer längst abgemeldet ist.
const KONTO_PREFIXE = [START_SNAPSHOT_PREFIX, OFFLINE_PACKAGE_PREFIX, 'rapport-draft:', 'offline-rapport-entwurf:', 'zuletzt-projekte:']

/** Alle Konten, von denen auf dem Gerät etwas liegt. */
function bekannteKonten(): string[] {
  const ids = new Set<string>()
  const hinterlegt = localStorage.getItem(SK.AUTHORIZED_USER_ID)
  if (hinterlegt) ids.add(hinterlegt)
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    for (const p of KONTO_PREFIXE) {
      if (k?.startsWith(p)) ids.add(k.slice(p.length).split(':')[0])
    }
  }
  return [...ids]
}

/** Storage-Migration v26 → v27. */
export function zieheWarteschlangenUm(): void {
  const konten = bekannteKonten()
  if (konten.length === 1) {
    for (const name of Object.values(SCHLANGE)) {
      const alt = leseListe<unknown>(name)
      if (alt.length > 0) speichereSchlange(name, konten[0], [...ladeSchlange<unknown>(name, konten[0]), ...alt])
      // Gleich weg, nicht erst am Schluss: bricht der Umzug ab (Speicher voll), läuft
      // er beim nächsten Start nochmals und hängte sonst dieselben Stempel doppelt an.
      localStorage.removeItem(name)
    }
  } else {
    const stempel = leseListe<QueuedAction>(SCHLANGE.STEMPEL)
    const entwuerfe = leseListe<{ payload?: { title?: string } }>(SCHLANGE.ENTWUERFE).map(e => e.payload?.title || 'ohne Titel')
    // Aufgaben-Haken sind entbehrlich (screens/projekte/taskQueue.ts): der Haken fehlt
    // sichtbar in der Liste und ist mit einem Tipp nachgeholt.
    if (stempel.length + entwuerfe.length > 0) {
      const eintrag: Herrenlos = { am: new Date().toISOString(), stempel, entwuerfe, ausgeblendet: [] }
      localStorage.setItem(HERRENLOS_KEY, JSON.stringify(eintrag))
    }
  }
  for (const name of Object.values(SCHLANGE)) localStorage.removeItem(name)
}

function lese(): Herrenlos | null {
  try {
    const h = JSON.parse(localStorage.getItem(HERRENLOS_KEY) || 'null') as Herrenlos | null
    if (!h || !Array.isArray(h.stempel) || !Array.isArray(h.entwuerfe)) return null
    if (Date.now() - Date.parse(h.am) > HERRENLOS_TAGE * 86_400_000) {
      localStorage.removeItem(HERRENLOS_KEY)
      return null
    }
    return h
  } catch {
    return null
  }
}

/** Was dieses Konto noch nicht weggetippt hat. */
export function ladeHerrenlose(userId: string): Pick<Herrenlos, HerrenloseArt> {
  const h = lese()
  const sichtbar = (art: HerrenloseArt) => h !== null && !(h.ausgeblendet ?? []).includes(`${art}:${userId}`)
  return {
    stempel: h && sichtbar('stempel') ? h.stempel : [],
    entwuerfe: h && sichtbar('entwuerfe') ? h.entwuerfe : [],
  }
}

/** Blendet den Hinweis für DIESES Konto aus — der Besitzer soll ihn noch sehen. */
export function blendeHerrenloseAus(art: HerrenloseArt, userId: string): void {
  const h = lese()
  if (!h) return
  h.ausgeblendet = [...(h.ausgeblendet ?? []), `${art}:${userId}`]
  localStorage.setItem(HERRENLOS_KEY, JSON.stringify(h))
}
