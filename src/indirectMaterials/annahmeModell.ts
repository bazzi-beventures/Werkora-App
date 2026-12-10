// Annahme je Zeile beim Bestätigen in der App (docs/specs/indirect-materials.md §14.4):
// das Fahrzeug als erste Zeile, dann die Positionen. Übergabe: «In Ordnung», «Mangel»,
// «Nicht erhalten» (das Fahrzeug nur die ersten zwei); Rücknahme: «Stimmt», «Stimmt nicht».
// Spiegel von `services/indirect_material_uebergabe.pruefe_annahme` und
// `bestaetigungssatz`. Ohne React, damit testbar.
import type { Annahme, MeinePosition, MeinVorgang, bestaetigeInDerApp } from '../api/indirectMaterialsMein'

/** Die Antwort der Person auf eine Zeile; `text` Pflicht bei «mangel». */
export interface AnnahmeZeile { annahme: Annahme; text: string | null }
export type PositionAnnahme = Parameters<typeof bestaetigeInDerApp>[3][number]

/** Schlüssel der Fahrzeugzeile; Positionen über Stück und Herkunft. */
export const FAHRZEUG = 'fahrzeug'

export type Antworten = Record<string, AnnahmeZeile | undefined>

export function zeilenSchluessel(p: Pick<MeinePosition, 'indirect_material_id' | 'quelle'>): string {
  return `${p.indirect_material_id}:${p.quelle}`
}

export function mitFahrzeug(v: Pick<MeinVorgang, 'vehicle_id'>): boolean {
  return !!v.vehicle_id
}

/** Die Knöpfe einer Zeile. */
export function optionen(art: MeinVorgang['art'], fahrzeug: boolean): { wert: Annahme; label: string }[] {
  if (art === 'ruecknahme') return [{ wert: 'ok', label: 'Stimmt' }, { wert: 'mangel', label: 'Stimmt nicht' }]
  const out: { wert: Annahme; label: string }[] = [{ wert: 'ok', label: 'In Ordnung' }, { wert: 'mangel', label: 'Mangel' }]
  if (!fahrzeug) out.push({ wert: 'fehlt', label: 'Nicht erhalten' })
  return out
}

/** Der Knopf oben: «Alle in Ordnung» bzw. «Alle stimmen». */
export function alleText(art: MeinVorgang['art']): string {
  return art === 'ruecknahme' ? 'Alle stimmen' : 'Alle in Ordnung'
}

/** Die Frage über dem Textfeld bei «Mangel» / «Stimmt nicht». */
export function mangelFrage(art: MeinVorgang['art']): string {
  return art === 'ruecknahme' ? 'Was stimmt nicht?' : 'Welcher Mangel?'
}

export function schluessel(v: Pick<MeinVorgang, 'vehicle_id' | 'positionen'>): string[] {
  return [...(mitFahrzeug(v) ? [FAHRZEUG] : []), ...v.positionen.map(zeilenSchluessel)]
}

/** Setzt die noch offenen Zeilen auf «ok»; Beantwortetes bleibt. */
export function alleOk(v: Pick<MeinVorgang, 'vehicle_id' | 'positionen'>, a: Antworten): Antworten {
  const out = { ...a }
  for (const k of schluessel(v)) if (!out[k]) out[k] = { annahme: 'ok', text: null }
  return out
}

function zeileFertig(z: AnnahmeZeile | undefined): boolean {
  return !!z && (z.annahme !== 'mangel' || !!z.text?.trim())
}

/** Unterschreiben geht erst, wenn jede Zeile eine Antwort hat (und «Mangel» einen Text). */
export function vollstaendig(v: Pick<MeinVorgang, 'vehicle_id' | 'positionen'>, a: Antworten): boolean {
  return schluessel(v).every(k => zeileFertig(a[k]))
}

export function offeneZeilen(v: Pick<MeinVorgang, 'vehicle_id' | 'positionen'>, a: Antworten): number {
  return schluessel(v).filter(k => !zeileFertig(a[k])).length
}

/** Der Satz über der Unterschrift, mit Zusatz wie auf dem Server. */
export function bestaetigungssatz(v: Pick<MeinVorgang, 'art' | 'vehicle_id' | 'positionen' | 'bestaetigung'>, a: Antworten): string {
  const annahmen = new Set(schluessel(v).map(k => a[k]?.annahme))
  const zusatz: string[] = []
  if (v.art === 'uebergabe') {
    if (annahmen.has('fehlt')) zusatz.push('Ausgenommen sind die als «nicht erhalten» vermerkten Positionen.')
    if (annahmen.has('mangel')) zusatz.push('Mängel sind je Position vermerkt.')
  } else if (annahmen.has('mangel')) {
    zusatz.push('Wo ich widerspreche, ist es je Position vermerkt.')
  }
  return [v.bestaetigung, ...zusatz].join(' ')
}

const sauber = (z: AnnahmeZeile): AnnahmeZeile => ({ annahme: z.annahme, text: z.text?.trim() || null })

/** Der Body fürs Bestätigen; nur mit vollständigen Antworten aufrufen. */
export function anfrage(v: Pick<MeinVorgang, 'vehicle_id' | 'positionen'>, a: Antworten): {
  fahrzeug: AnnahmeZeile | null
  positionen: PositionAnnahme[]
} {
  const fz = mitFahrzeug(v) ? a[FAHRZEUG] : undefined
  return {
    fahrzeug: fz ? sauber(fz) : null,
    positionen: v.positionen.map(p => ({
      indirect_material_id: p.indirect_material_id, quelle: p.quelle,
      ...sauber(a[zeilenSchluessel(p)] ?? { annahme: 'ok', text: null }),
    })),
  }
}
