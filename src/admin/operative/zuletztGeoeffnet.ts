// «Zuletzt geöffnet» — die letzten Projekte, die dieses Konto im Admin geöffnet
// hat, mit Zeitpunkt (Wunsch Luca, 2026-12-07: «die letzten 30 Projekte mit Datum»).
//
// Bewusst NUR im Browser (localStorage, pro Konto) und nicht aus dem
// `access_log`: das Zugriffsprotokoll ist eine Kontrolle für die Geschäftsleitung
// (docs/specs/zugriffsprotokoll.md), keine persönliche Merkliste. Diese Liste
// sieht niemand ausser dem Konto selbst, auf diesem Gerät.
//
// Die Regeln sind reine Funktionen, damit sie ohne React testbar sind.

import type { Project } from '../../api/admin/projects'
import { projectCustomerName } from '../utils/project'
import { type ZuletztEintrag, ZULETZT_MAX } from '../../shared/zuletztProjekte'

// Speicher (Key, Lesen, Schreiben) liegt in shared/ — die Support-Meldung liest
// dieselbe Liste. Hier re-exportiert, damit die Admin-Seite eine Quelle hat.
export { leseZuletzt, schreibeZuletzt, ZULETZT_MAX, type ZuletztEintrag } from '../../shared/zuletztProjekte'

/** Eintrag aus einer Projektzeile. Name und Kunde werden mitgemerkt, damit die
 *  Liste ohne Abfrage gezeichnet werden kann. */
export function eintragAus(p: Project, now: Date = new Date()): ZuletztEintrag {
  return {
    id: p.id,
    name: p.name,
    nummer: p.project_id_text ?? null,
    kunde: projectCustomerName(p) || null,
    at: now.toISOString(),
  }
}

/** Neue Liste nach dem Öffnen: das Projekt steht vorne (ein früherer Eintrag
 *  desselben Projekts verschwindet), gedeckelt auf `max`. */
export function merke(
  liste: readonly ZuletztEintrag[],
  eintrag: ZuletztEintrag,
  max: number = ZULETZT_MAX,
): ZuletztEintrag[] {
  return [eintrag, ...liste.filter(e => e.id !== eintrag.id)].slice(0, max)
}

function lokalerTag(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

/** «heute, 16:28» / «gestern, 09:10» / «05.12.2026, 14:02». */
export function zeitpunktText(iso: string, now: Date = new Date()): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const zeit = d.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })
  if (lokalerTag(d) === lokalerTag(now)) return `heute, ${zeit}`
  const gestern = new Date(now)
  gestern.setDate(now.getDate() - 1)
  if (lokalerTag(d) === lokalerTag(gestern)) return `gestern, ${zeit}`
  const datum = d.toLocaleDateString('de-CH', { day: '2-digit', month: '2-digit', year: 'numeric' })
  return `${datum}, ${zeit}`
}
