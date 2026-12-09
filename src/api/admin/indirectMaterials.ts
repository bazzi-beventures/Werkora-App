// Indirect Materials (WF-59, docs/specs/indirect-materials.md): Werkzeug, Geräte und
// Fahrzeuge als Stammdaten. Reiter im Screen «Material / Lager», Modul
// `indirect_materials` (Beta). Bestand und Standort ändern nur über das Journal
// (`buchen`, `ausscheiden`), nie direkt.
import { apiFetch, apiFormFetch, apiUrl } from '../client'
import type { Antwort } from '../generated'

export type ImUebersicht = Antwort<'ImUebersicht'>
export type ImTermin = Antwort<'ImTermin'>
export type ImStammsatz = Antwort<'ImStammsatz'>
export type ImStammsatzDetail = Antwort<'ImStammsatzDetail'>
export type ImFahrzeug = Antwort<'ImFahrzeug'>
export type ImFahrzeugDetail = Antwort<'ImFahrzeugDetail'>
export type ImPerson = Antwort<'ImPerson'>
export type ImOrt = Antwort<'ImOrt'>
export type ImAnBord = Antwort<'ImAnBord'>
export type ImBewegung = Antwort<'ImBewegung'>
export type ImDatei = Antwort<'ImDatei'>
export type ImImportSpalten = Antwort<'ImImportSpalten'>
export type ImImportErgebnis = Antwort<'ImImportErgebnis'>

export type ImOrtArt = 'magazin' | 'fahrzeug' | 'person'
export type ImFuehrung = ImStammsatz['fuehrung']
export type ImZustand = NonNullable<ImStammsatz['zustand']>
export type ImAusscheideGrund = NonNullable<ImStammsatz['ausscheide_grund']>
export type ImFahrzeugArt = ImFahrzeug['art']

const BASIS = '/pwa/admin/indirect-materials'
const id = (v: string) => encodeURIComponent(v)

// Anfrage-Typen: aus den Antwort-Typen abgeleitet, wo die Felder dieselben sind
// (handTypen-Ratchet: keine handgeschriebenen Objekttypen im api/-Layer).

/** Die Felder, die Anlegen und Bearbeiten gemeinsam haben. */
export type ImStammsatzFelder = Pick<ImStammsatz,
  | 'bezeichnung' | 'kategorie' | 'inventar_nr' | 'seriennummer' | 'hersteller' | 'typ'
  | 'anschaffung_am' | 'anschaffungswert' | 'naechste_pruefung_am' | 'zustand' | 'notiz'>

/** Anlegen: dazu Führung, Anfangsmenge und erster Standort (Zugang im Journal). */
export type ImStammsatzNeu = ImStammsatzFelder & Pick<ImStammsatz, 'fuehrung'> & Pick<ImOrt, 'ort_art' | 'ort_id' | 'menge'>

export type ImBuchungsGrund = 'zuteilung' | 'rueckgabe' | 'korrektur' | 'defekt' | 'neu'

/** Eine Buchung von Hand; `von_*` leer beim Zugang, `nach_*` leer beim Abgang. */
export type ImBuchung = Pick<ImBewegung, 'art' | 'menge' | 'notiz'> & Record<'von_art' | 'nach_art', ImOrtArt | null>
  & Record<'von_id' | 'nach_id', string | null> & Record<'grund', ImBuchungsGrund>

export type ImFahrzeugFelder = Pick<ImFahrzeug,
  | 'name' | 'kennzeichen' | 'marke_modell' | 'art' | 'staff_id' | 'is_active'
  | 'mfk_faellig_am' | 'service_faellig_am' | 'notiz'>

const json = (method: string, body: unknown) => ({
  method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
})

export function getImUebersicht(): Promise<ImUebersicht> {
  return apiFetch<ImUebersicht>(BASIS)
}

// ─── Werkzeug & Geräte ──────────────────────────────────────

export function legeWerkzeugAn(felder: ImStammsatzNeu): Promise<ImStammsatz> {
  return apiFetch<ImStammsatz>(`${BASIS}/werkzeug`, json('POST', felder))
}

export function getWerkzeug(materialId: string): Promise<ImStammsatzDetail> {
  return apiFetch<ImStammsatzDetail>(`${BASIS}/werkzeug/${id(materialId)}`)
}

export function aendereWerkzeug(materialId: string, felder: ImStammsatzFelder): Promise<ImStammsatz> {
  return apiFetch<ImStammsatz>(`${BASIS}/werkzeug/${id(materialId)}`, json('PATCH', felder))
}

export function bucheWerkzeug(materialId: string, buchung: ImBuchung): Promise<ImBewegung> {
  return apiFetch<ImBewegung>(`${BASIS}/werkzeug/${id(materialId)}/buchen`, json('POST', buchung))
}

export function scheideWerkzeugAus(
  materialId: string, grund: ImAusscheideGrund, notiz: string | null,
): Promise<ImStammsatz> {
  return apiFetch<ImStammsatz>(`${BASIS}/werkzeug/${id(materialId)}/ausscheiden`, json('POST', { grund, notiz }))
}

// ─── Fahrzeuge ──────────────────────────────────────────────

export function legeFahrzeugAn(felder: ImFahrzeugFelder): Promise<ImFahrzeug> {
  return apiFetch<ImFahrzeug>(`${BASIS}/fahrzeuge`, json('POST', felder))
}

export function getFahrzeug(vehicleId: string): Promise<ImFahrzeugDetail> {
  return apiFetch<ImFahrzeugDetail>(`${BASIS}/fahrzeuge/${id(vehicleId)}`)
}

export function aendereFahrzeug(vehicleId: string, felder: ImFahrzeugFelder): Promise<ImFahrzeug> {
  return apiFetch<ImFahrzeug>(`${BASIS}/fahrzeuge/${id(vehicleId)}`, json('PATCH', felder))
}

// ─── Fotos (Strg+V wie beim Katalogmaterial) ────────────────

/** Wem Foto und Dokumente gehören: einem Werkzeug oder einem Fahrzeug. */
export type ImBezug = 'werkzeug' | 'fahrzeuge'

export async function ladeImBildHoch(bezug: ImBezug, bezugId: string, file: File): Promise<string | null> {
  const fd = new FormData()
  fd.append('file', file)
  const res = await apiFormFetch<Antwort<'ImBild'>>(`${BASIS}/${bezug}/${id(bezugId)}/bild`, fd)
  return res.image_url
}

export async function loescheImBild(bezug: ImBezug, bezugId: string): Promise<void> {
  await apiFetch<Antwort<'ImBild'>>(`${BASIS}/${bezug}/${id(bezugId)}/bild`, { method: 'DELETE' })
}

// ─── Dokumente (Fahrzeugausweis, Prüfprotokoll, Rechnung) ───

export async function ladeImDateienHoch(bezug: ImBezug, bezugId: string, dateien: File[]): Promise<ImDatei[]> {
  const fd = new FormData()
  for (const f of dateien) fd.append('dateien', f)
  const res = await apiFormFetch<Antwort<'ImDateien'>>(`${BASIS}/${bezug}/${id(bezugId)}/dateien`, fd)
  return res.dateien
}

/** Direkter Link (Cookie-Sitzung wie bei den Projektdateien); PDF und Bilder öffnen
 *  im Browser, alles andere lädt herunter. */
export function imDateiUrl(dateiId: string): string {
  return apiUrl(`${BASIS}/dateien/${id(dateiId)}`)
}

export async function loescheImDatei(dateiId: string): Promise<void> {
  await apiFetch<Antwort<'Erledigt'>>(`${BASIS}/dateien/${id(dateiId)}`, { method: 'DELETE' })
}

// ─── Import aus Excel/CSV (Spec §6.4) ───────────────────────

export function leseImImportSpalten(file: File): Promise<ImImportSpalten> {
  const fd = new FormData()
  fd.append('file', file)
  return apiFormFetch<ImImportSpalten>(`${BASIS}/import/spalten`, fd)
}

export function importiereIm(
  file: File, zuordnung: Record<string, string | null>, uebernehmen: boolean,
): Promise<ImImportErgebnis> {
  const fd = new FormData()
  fd.append('file', file)
  fd.append('zuordnung', JSON.stringify(zuordnung))
  fd.append('uebernehmen', uebernehmen ? 'true' : 'false')
  return apiFormFetch<ImImportErgebnis>(`${BASIS}/import`, fd)
}
