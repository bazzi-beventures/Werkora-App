// Vergleich «Ist gegen Bestand» für die Frontend-Ratchets, die ein Skript statt
// eines Vitest-Guards prüft (Spec docs/specs/tech-schulden-2026-12.md §7.2):
// Komplexität je Datei (eslint-gate.mjs) und toter Code (toter-code.mjs).
// Beide Bestände dürfen nur sinken: mehr als im Bestand bricht das Gate, weniger
// verlangt, den Bestand nachzuziehen — sonst wüchse unbemerkt Neues nach.

/** Zahl je Schlüssel (z.B. Funktionen über der Grenze je Datei). */
export function pruefeZaehlung(ist, bestand, was) {
  const probleme = []
  for (const [rel, n] of Object.entries(ist).sort()) {
    const erlaubt = bestand[rel] ?? 0
    if (n > erlaubt) {
      probleme.push(`${rel}: ${n} ${was}, Bestand ${erlaubt} — erst einen Teil herausziehen, den Bestand nicht anheben`)
    }
  }
  for (const [rel, erlaubt] of Object.entries(bestand).sort()) {
    const n = ist[rel] ?? 0
    if (n < erlaubt) {
      probleme.push(`${rel}: nur noch ${n}, Bestand ${erlaubt} — ${n === 0 ? 'Eintrag streichen' : `auf ${n} senken`}`)
    }
  }
  return probleme
}

/** Menge von Funden (z.B. «exports src/a.ts: foo»). */
export function pruefeListe(ist, bestand) {
  const erlaubt = new Set(bestand)
  const gefunden = new Set(ist)
  return [
    ...[...gefunden].filter(f => !erlaubt.has(f)).sort()
      .map(f => `${f} — neu: entfernen statt in den Bestand aufnehmen`),
    ...[...erlaubt].filter(f => !gefunden.has(f)).sort()
      .map(f => `${f} — steht im Bestand, ist aber erledigt: Eintrag streichen`),
  ]
}
