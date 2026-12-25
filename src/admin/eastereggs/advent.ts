// Kalender der Weihnachts-Eier (Feature `eastereggs`, Parameter
// `weihnachtsmuetze`, `adventskerzen`, `sprechblase`, `schneeflocken`).
//
// Rein und ohne DOM, damit die eine Stelle, die falsch sein kann — welcher
// Sonntag der erste Advent ist und wie viele Kerzen heute brennen — prüfbar
// bleibt (advent.test.ts). Gerechnet wird im lokalen Datum des Browsers: die
// Kerze soll am Sonntagmorgen brennen, an dem der Nutzer die App öffnet.

/** Der vierte Advent: der letzte Sonntag am oder vor dem 24. Dezember. */
export function vierterAdvent(jahr: number): Date {
  const heiligabend = new Date(jahr, 11, 24)
  return new Date(jahr, 11, 24 - heiligabend.getDay())
}

/** Der erste Advent: drei Wochen vor dem vierten (27. November bis 3. Dezember). */
export function ersterAdvent(jahr: number): Date {
  const vierter = vierterAdvent(jahr)
  return new Date(jahr, vierter.getMonth(), vierter.getDate() - 21)
}

function tagesbeginn(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

/**
 * Ist Weihnachtszeit? Vom ersten Advent bis und mit Stephanstag (26. Dezember).
 * Ab dem 27. verschwinden Mütze, Kerzen und Schnee von selbst und kommen am
 * nächsten ersten Advent wieder — niemand muss ans Ausschalten denken.
 * Bis 2026-12-25 galt bis Dreikönig; Luca wollte es nach Weihnachten vorbei.
 * Silvester und Neujahr haben ihr eigenes Ei (`festtag`, Feuerwerk).
 */
export function istWeihnachtszeit(jetzt: Date): boolean {
  const tag = tagesbeginn(jetzt)
  // Der erste Advent fällt auf den 27. November bis 3. Dezember.
  const m = tag.getMonth()
  if (m < 10 || (m === 11 && tag.getDate() > 26)) return false
  return tag >= ersterAdvent(tag.getFullYear())
}

/**
 * Wie viele Adventskerzen brennen heute (0–4)?
 *
 * Je erreichtem Adventssonntag eine mehr, vom 24. bis 26. Dezember
 * alle vier. Ausserhalb der Weihnachtszeit 0.
 */
export function brennendeKerzen(jetzt: Date): number {
  if (!istWeihnachtszeit(jetzt)) return 0
  const tag = tagesbeginn(jetzt)
  if (tag.getMonth() === 11 && tag.getDate() >= 24) return 4
  const erster = ersterAdvent(tag.getFullYear())
  const tage = Math.round((tag.getTime() - erster.getTime()) / 86_400_000)
  return Math.min(4, Math.floor(tage / 7) + 1)
}

/**
 * Welcher Festtag ist heute? `weihnachten` am 24. und 25. Dezember
 * (Schlitten), `silvester` am 31. Dezember und 1. Januar (Feuerwerk), sonst
 * `null`. Lokales Datum, wie die Kerzen.
 */
export function festtag(jetzt: Date): 'weihnachten' | 'silvester' | null {
  const m = jetzt.getMonth(), d = jetzt.getDate()
  if (m === 11 && (d === 24 || d === 25)) return 'weihnachten'
  if ((m === 11 && d === 31) || (m === 0 && d === 1)) return 'silvester'
  return null
}

/**
 * Millisekunden bis Mitternacht ins neue Jahr, wenn heute Silvester
 * (31. Dezember) ist — sonst `null`. Für das grosse Neujahrsfeuerwerk.
 */
export function msBisNeujahr(jetzt: Date): number | null {
  if (jetzt.getMonth() !== 11 || jetzt.getDate() !== 31) return null
  return new Date(jetzt.getFullYear() + 1, 0, 1).getTime() - jetzt.getTime()
}

/** Lokales Datum als `JJJJ-MM-TT` — Schlüssel für «einmal am Tag». */
export function tagesSchluessel(jetzt: Date): string {
  const mm = String(jetzt.getMonth() + 1).padStart(2, '0')
  const dd = String(jetzt.getDate()).padStart(2, '0')
  return `${jetzt.getFullYear()}-${mm}-${dd}`
}
