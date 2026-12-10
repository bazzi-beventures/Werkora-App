// «Mein Fahrzeug» in der Monteur-App (Betriebsmaterial, docs/specs/indirect-materials.md §8,
// §14): lesen, was der Person zugeteilt ist, einen offenen Vorgang Zeile für Zeile annehmen
// und unterschreiben, «defekt» oder «verloren» melden (am Gegenstand oder am Fahrzeug) und
// die eigenen Meldungen ändern oder zurückziehen. Die Person ist immer die der Sitzung.
import { apiFetch, apiFormFetch, apiUrl } from './client'
import type { Antwort } from './generated'

export type ImMein = Antwort<'ImMein'>
export type MeinFahrzeug = Antwort<'MeinFahrzeug'>
export type MeinGegenstand = Antwort<'MeinGegenstand'>
export type MeinVorgang = Antwort<'MeinVorgang'>
export type ImMeldung = Antwort<'ImMeldung'>
export type MeineMeldung = Antwort<'MeineMeldung'>
export type MeldungArt = ImMeldung['art']
export type MeinePosition = Antwort<'MeinePosition'>
/** Die Antwort der Person auf eine Zeile (§14.4); `text` Pflicht bei «mangel». Anfrage-Bodies
 *  stehen nicht im Generat, die Zeilen stehen deshalb in der Signatur von `bestaetigeInDerApp`. */
export type Annahme = 'ok' | 'mangel' | 'fehlt'

const BASIS = '/pwa/indirect-materials/mein'

export function getMein(): Promise<ImMein> {
  return apiFetch<ImMein>(BASIS)
}

const json = (body: unknown) => ({
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
})

/** Unterschrift in der App (PNG als Data-URI) mit der Antwort je Zeile; `fahrzeug` nur
 *  bei einem Vorgang mit Fahrzeug (erste Zeile). */
export function bestaetigeInDerApp(
  handoverId: string, unterschrift: string,
  fahrzeug: { annahme: Annahme; text: string | null } | null,
  positionen: (Pick<MeinePosition, 'indirect_material_id' | 'quelle'> & { annahme: Annahme; text: string | null })[],
): Promise<Antwort<'MeinBestaetigt'>> {
  return apiFetch<Antwort<'MeinBestaetigt'>>(`${BASIS}/vorgaenge/${encodeURIComponent(handoverId)}/bestaetigen`,
    json({ unterschrift, fahrzeug, positionen }))
}

/** Melden am Gegenstand oder am eigenen Fahrzeug (dort nur «defekt»). */
export function melde(
  ziel: { materialId: string } | { vehicleId: string }, art: MeldungArt, text: string, foto: File | null,
): Promise<ImMeldung> {
  const fd = new FormData()
  if ('materialId' in ziel) fd.append('indirect_material_id', ziel.materialId)
  else fd.append('vehicle_id', ziel.vehicleId)
  fd.append('art', art)
  if (text.trim()) fd.append('text', text.trim())
  if (foto) fd.append('foto', foto)
  return apiFormFetch<ImMeldung>(`${BASIS}/meldungen`, fd)
}

/** Eigene offene Meldung ändern: Text, Foto (neu, ersetzen, entfernen), Art nur
 *  zwischen «defekt» und «verloren». */
export function aendereMeldung(
  issueId: string, aenderung: { art: MeldungArt; text: string; foto: File | null; fotoEntfernen: boolean },
): Promise<ImMeldung> {
  const fd = new FormData()
  fd.append('art', aenderung.art)
  fd.append('text', aenderung.text.trim())
  if (aenderung.foto) fd.append('foto', aenderung.foto)
  if (aenderung.fotoEntfernen) fd.append('foto_entfernen', 'true')
  return apiFormFetch<ImMeldung>(`${BASIS}/meldungen/${encodeURIComponent(issueId)}`, fd, 'PUT')
}

export function zieheMeldungZurueck(issueId: string, grund: string): Promise<ImMeldung> {
  return apiFetch<ImMeldung>(`${BASIS}/meldungen/${encodeURIComponent(issueId)}/zurueckziehen`,
    json({ grund: grund.trim() || null }))
}

export function meineMeldungFotoUrl(issueId: string): string {
  return apiUrl(`${BASIS}/meldungen/${encodeURIComponent(issueId)}/foto`)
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
