// «Mein Fahrzeug» in der Monteur-App (Indirect Materials, docs/specs/indirect-materials.md §8):
// lesen, was der Person zugeteilt ist, einen offenen Vorgang mit Unterschrift bestätigen und
// je Gegenstand «defekt» oder «verloren» melden. Die Person ist immer die der Sitzung.
import { apiFetch, apiFormFetch } from './client'
import type { Antwort } from './generated'

export type ImMein = Antwort<'ImMein'>
export type MeinFahrzeug = Antwort<'MeinFahrzeug'>
export type MeinGegenstand = Antwort<'MeinGegenstand'>
export type MeinVorgang = Antwort<'MeinVorgang'>
export type ImMeldung = Antwort<'ImMeldung'>
export type MeldungArt = ImMeldung['art']

const BASIS = '/pwa/indirect-materials/mein'

export function getMein(): Promise<ImMein> {
  return apiFetch<ImMein>(BASIS)
}

/** Unterschrift in der App (PNG als Data-URI). */
export function bestaetigeInDerApp(handoverId: string, unterschrift: string): Promise<Antwort<'MeinBestaetigt'>> {
  return apiFetch<Antwort<'MeinBestaetigt'>>(`${BASIS}/vorgaenge/${encodeURIComponent(handoverId)}/bestaetigen`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ unterschrift }),
  })
}

export function melde(materialId: string, art: MeldungArt, text: string, foto: File | null): Promise<ImMeldung> {
  const fd = new FormData()
  fd.append('indirect_material_id', materialId)
  fd.append('art', art)
  if (text.trim()) fd.append('text', text.trim())
  if (foto) fd.append('foto', foto)
  return apiFormFetch<ImMeldung>(`${BASIS}/meldungen`, fd)
}

// ─── Inventur (§9) ──────────────────────────────────────────

export type MeineInventur = Antwort<'MeineInventur'>
export type MeinInventurPosition = Antwort<'MeinInventurPosition'>
export type InventurBefund = NonNullable<MeinInventurPosition['befund']>

/** Eine gezählte Zeile, Felder aus dem Antwort-Modell; Funde kommen separat. */
export type InventurEingabe = Pick<MeinInventurPosition, 'id' | 'ist_menge' | 'notiz'> & { befund: Exclude<InventurBefund, 'fund'> | null }
export type InventurFund = Antwort<'MeinFund'>

/**
 * Was die zählende Person schickt; der Server leitet bei Mengen den Befund ab.
 * Anfrage-Bodies stehen nicht im Generat (es kennt nur Antworten), die Zeilen
 * sind deshalb aus den Antwort-Modellen abgeleitet.
 */
export type InventurErfassung = Parameters<typeof erfasseMeineInventur>[1]

/** Zwischenspeichern oder einreichen. Einreichen ändert keinen Bestand. */
export function erfasseMeineInventur(
  countId: string,
  body: { positionen: InventurEingabe[]; funde: InventurFund[]; einreichen: boolean },
): Promise<Antwort<'MeineInventurGespeichert'>> {
  return apiFetch<Antwort<'MeineInventurGespeichert'>>(`${BASIS}/inventuren/${encodeURIComponent(countId)}`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
}
