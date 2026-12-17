import { trackApiError } from '../shared/breadcrumbs'
import { noteNetworkFailure, noteRequestSuccess } from './connectionHealth'
import { beginMutation, endMutation } from './reloadGuard'
import { kontoHeader, meldeKontoWechsel, vergissKonto } from './sitzungsKonto'
import { alsProjektSperre, frageProjektSperre, mitTrotzdem } from '../shared/projektSperre'
const BASE_URL = import.meta.env.VITE_API_URL ?? ''

// Absolute URL für direkte Browser-Navigation (z.B. <a href> in neuem Tab).
// Backend liegt auf anderer Origin als die PWA — relative Pfade würden auf
// die PWA-Origin zeigen. Cookies werden trotzdem mitgesendet (SameSite=None).
export const apiUrl = (path: string): string => `${BASE_URL}${path}`

// Auth läuft ausschliesslich via httpOnly-Cookie (pwa_session). Kein Token in
// localStorage → XSS kann ihn nicht stehlen. Cross-Origin (GitHub Pages →
// Railway) funktioniert via SameSite=None; Secure Cookies + credentials:'include'.
// CSRF-Schutz: Server prüft Origin-Header serverseitig (siehe agents/app.py).

export class ApiError extends Error {
  // Maschinenlesbarer Code aus einem strukturierten Fehler-Body
  // ({detail: {code, message}}), sonst undefined. `message` bleibt der Klartext
  // für die Anzeige; der Code ist für Aufrufer, die AUF einen bestimmten Fehler
  // reagieren müssen (z.B. 'absence_conflict' → Rückfrage statt Fehlermeldung)
  // und sich dafür nicht auf Meldungstexte verlassen sollen.
  constructor(public status: number, message: string, public code?: string) {
    super(message)
  }
}

// status 0 = fetch ist mit TypeError abgebrochen. Das passiert bei echtem
// Verbindungsabbruch (kein Internet, DNS, Timeout) — aber auch bei CORS-Block,
// Cert-Fehler, Mixed-Content oder einem Backend, das diesen Origin nicht mehr
// akzeptiert. Beim Bevenetures-Domain-Wechsel hat genau das die App auf alten
// Installationen in eine Endlos-Offline-Queue geschoben (Origin gewechselt,
// Backend hat alten Origin geblockt, Browser war online, App hielt sich für
// offline und queuete jede Aktion).
//
// Daher: nur als "offline" zählen, wenn der Browser selbst sagt, dass er
// offline ist. Sonst echten Fehler nach oben durchreichen.
export const isOfflineError = (e: unknown): boolean =>
  e instanceof ApiError &&
  e.status === 0 &&
  typeof navigator !== 'undefined' &&
  navigator.onLine === false

// status 0 unabhängig vom onLine-Flag — fängt auch "verbunden, aber kein
// Durchkommen" (Funkloch mit Empfangsbalken, Timeout). Kann aber genauso ein
// CORS-/Cert-/Origin-Problem sein (siehe oben). Deshalb NUR in Flows verwenden,
// die in eine Offline-Queue mit Versuchs-Deckel (MAX_DRAIN_ATTEMPTS) schreiben —
// ohne Deckel droht wieder die Endlos-Queue vom Bevenetures-Domain-Wechsel.
export const isNetworkError = (e: unknown): boolean =>
  e instanceof ApiError && e.status === 0

let sessionExpiredHandled = false

// Wird von App.tsx aufgerufen sobald der User sich wieder einloggt,
// damit eine spaetere, zweite abgelaufene Session erneut ein Event ausloesen kann.
export function resetSessionExpiredFlag() { sessionExpiredHandled = false }

function handleExpiredSession(status: number, detail: string, path: string): boolean {
  // Auth-Endpoints sind der Wiedereinstiegspunkt — dort nicht feuern (sonst Loop bei Falsch-Passwort)
  if (path.startsWith('/pwa/auth/')) return false
  const expired = status === 401 || (status === 403 && detail === 'csrf_invalid')
  if (!expired) return false
  if (sessionExpiredHandled) return true
  sessionExpiredHandled = true
  window.dispatchEvent(new CustomEvent('auth:expired'))
  return true
}

// Die Sitzung eines Betreiber-Kontos ist gültig, aber noch nicht mit zweitem
// Faktor bestätigt (docs/specs/betreiber-mfa.md §6.2). Kein «abgelaufen»: die
// Betreiber-Seite zeigt daraufhin «Anmeldung bestätigen».
// Dazu 409 `konto_gewechselt`: das Cookie gehört inzwischen einem anderen Konto
// (Anmeldung im Nachbar-Tab) — der Tab lädt neu (api/sitzungsKonto.ts).
function meldeFehlendeBestaetigung(status: number, code: string | undefined, text?: string) {
  if (status === 403 && code === 'mfa_required') {
    window.dispatchEvent(new CustomEvent('auth:mfa-required'))
  }
  meldeKontoWechsel(status, code, text)
}

async function parseErrorDetail(res: Response): Promise<{ text: string; code?: string; raw?: unknown }> {
  // Diagnose-Breadcrumb (Spec docs/specs/support-ticket.md §5.3). Hier, weil
  // JEDER Fehlerpfad des Clients durch diese Funktion läuft — ein Aufruf statt
  // drei. Festgehalten werden nur Pfad und Statuscode, nie Inhalte: die Spur
  // verlässt mit einer Support-Meldung den Mandanten.
  try {
    trackApiError(new URL(res.url).pathname, res.status)
  } catch {
    /* res.url leer/relativ (Testumgebung) — die Spur ist Beiwerk, nie ein Fehler */
  }
  let detail: unknown = res.statusText
  let code: string | undefined
  let raw: unknown
  try {
    const body = await res.json()
    raw = body.detail
    // detail ist meist ein String-Code; strukturierte Fehler (z.B. Passwort-Policy)
    // liefern {code, message} — dann den Klartext zeigen statt "[object Object]".
    if (body.detail && typeof body.detail === 'object' && typeof body.detail.message === 'string') {
      detail = body.detail.message
      if (typeof body.detail.code === 'string') code = body.detail.code
    } else if (
      body.detail && typeof body.detail === 'object' &&
      Array.isArray(body.detail.errors) &&
      body.detail.errors.every((e: unknown) => typeof e === 'string')
    ) {
      // Feldweise Validierungsfehler der Registry ({errors: [...]}, gesetzt in
      // agents/routers/admin_tenant_settings.py). Ohne diesen Zweig war `detail`
      // ein Objekt ohne `.message` — der Fallback unten machte daraus
      // "Serverfehler (HTTP 400)", und der Superadmin sah beim Speichern eines
      // Feature-Flags nicht, WELCHES Feld ausserhalb seiner Grenzen lag.
      // Mit ' · ' verbunden statt mit Zeilenumbruch: die Meldung landet mal im
      // Toast, mal in einem schlichten `{error && …}`-Div — keine dieser Flaechen
      // hat 'white-space: pre-line', ein '\n' waere dort still ein Leerzeichen.
      detail = (body.detail.errors as string[]).join(' · ')
    } else {
      // `detail` ist die app-weite Fehlerform (FastAPI HTTPException). Manche
      // neueren Endpoints (z.B. manueller Rapport) antworten mit `{ error: … }` —
      // als Fallback lesen, damit die deutsche Meldung nicht auf "Bad Request" fällt.
      detail = body.detail ?? body.error ?? detail
    }
  } catch {
    // Body ist kein JSON (HTML vom Edge-Proxy, leere Antwort) — dann bleibt
    // `detail` auf dem Statuszeilen-Fallback stehen, der unten gesetzt wird.
  }
  // Nie leer und nie ein Objekt zurückgeben. Zwei reale Fälle laufen sonst als
  // stumme Fehler durch, weil die Screens ihre Meldung mit `{error && …}` rendern
  // und ein Leerstring dort NICHTS anzeigt (Spinner stoppt, sonst passiert nichts):
  //   1. Antworten vom Edge-Proxy (502/504, Body ist HTML statt JSON) — dann greift
  //      der statusText-Fallback, und der ist über HTTP/2 IMMER leer, weil HTTP/2
  //      keine Reason-Phrase mehr kennt.
  //   2. FastAPI-Validierungsfehler liefern `detail` als Array von Objekten.
  //      (Das app-eigene `{errors: [...]}` fängt der Zweig oben ab.)
  const text = typeof detail === 'string' ? detail.trim() : ''
  return { text: text || `Serverfehler (HTTP ${res.status})`, code, raw }
}

// Server-Code für «Sitzung liess sich gerade nicht prüfen» — ausdrücklich KEIN
// «Sitzung abgelaufen» (das wäre 401). Siehe Support WS-28.
const AUTH_UNAVAILABLE = 'auth_unavailable'
export const AUTH_RETRY_DELAY_MS = 1500

export interface ApiFetchOptions extends RequestInit {
  // Bricht den Request nach dieser Zeit ab (wird zu ApiError status 0). Für
  // Aktionen mit Offline-Queue: im Funkloch hängt fetch sonst minutenlang,
  // bevor die Aktion überhaupt gequeued werden kann.
  timeoutMs?: number
}

// `T` ist die erwartete Antwortform: `apiFetch<Project[]>('/pwa/admin/projects')`.
// Das ersetzt den früheren nachgestellten `as Promise<…>`-Cast — beides ist
// dieselbe Zusicherung (geprüft wird zur Laufzeit nichts), aber die Zusicherung
// steht jetzt am Aufruf statt hinter ihm, und ohne Default `unknown` fällt auf,
// wo sie fehlt. Wer die Form nicht kennt, lässt `T` weg und bekommt `unknown`.
export async function apiFetch<T = unknown>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const { timeoutMs, ...init } = options
  // Ein schreibender Request läuft: solange darf ein App-Update nicht neu
  // laden (api/reloadGuard.ts) — sonst bricht Speichern oder Upload mittendrin ab.
  const mutating = (init.method ?? 'GET').toUpperCase() !== 'GET'
  // Anmelden/Abmelden in DIESEM Tab: das Konto wechselt gleich selbst, der
  // Abgleich ruht bis zum nächsten /pwa/me (api/sitzungsKonto.ts).
  if (mutating && path.startsWith('/pwa/auth/')) vergissKonto()
  if (mutating) beginMutation()
  const controller = timeoutMs !== undefined ? new AbortController() : null
  const timer = controller !== null ? setTimeout(() => controller.abort(), timeoutMs) : null
  try {
    const send = () => fetch(`${BASE_URL}${path}`, {
      ...init,
      ...(controller !== null ? { signal: controller.signal } : {}),
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...kontoHeader(path),
        ...(init.headers ?? {}),
      },
    })
    let res = await send()

    // Beweist diese Antwort, dass die Leitung trägt? Nur bei einem MUTIERENDEN
    // Request. Der Service Worker bedient `/pwa/`-GETs per NetworkFirst aus dem
    // `api-cache` (vite.config.ts), und ein Cache-Treffer ist von einer echten
    // Netz-Antwort nicht zu unterscheiden — er würde die Leitung ausgerechnet
    // in der Tiefgarage als «trägt» melden und den Einstieg ins Offline-Formular
    // unterdrücken. Die Cache API speichert nur GETs, ein durchgekommenes POST
    // ist also immer echt. Ein 500 zählt dabei mit: der Server war erreichbar.
    if (mutating) noteRequestSuccess()

    if (!res.ok) {
      let { text, code, raw } = await parseErrorDetail(res)
      // Die Sitzungsprüfung kam gerade nicht an die DB (Server: 503
      // auth_unavailable, agents/routers/_deps.py). Der Request ist dabei nie
      // bis zum Handler gelangt — ein zweiter Versuch ist auch für POST/PATCH
      // gefahrlos und fängt den typischen Sekunden-Aussetzer ab, ohne dass der
      // Nutzer eine Fehlermeldung sieht. Genau einmal, damit ein echter Ausfall
      // nicht in einer Schleife hängt.
      if (res.status === 503 && code === AUTH_UNAVAILABLE) {
        await new Promise(resolve => setTimeout(resolve, AUTH_RETRY_DELAY_MS))
        res = await send()
        if (res.ok) return res.json()
        ;({ text, code, raw } = await parseErrorDetail(res))
      }
      // Abgeschlossenes Projekt: die Admin-App fragt «reaktivieren?» und der
      // Aufruf läuft danach ein zweites Mal (shared/projektSperre.ts).
      const sperre = res.status === 409 ? alsProjektSperre(raw) : null
      if (sperre) {
        const antwort = await frageProjektSperre(sperre)
        if (antwort === 'nochmal') return apiFetch<T>(path, options)
        if (antwort === 'trotzdem') return apiFetch<T>(mitTrotzdem(path), options)
      }
      if (handleExpiredSession(res.status, text, path)) {
        throw new ApiError(res.status, 'Sitzung abgelaufen')
      }
      meldeFehlendeBestaetigung(res.status, code, text)
      throw new ApiError(res.status, text, code)
    }

    return res.json()
  } catch (e) {
    if (e instanceof ApiError) throw e
    // Kein Durchkommen. Das merkt sich `connectionHealth`, damit die Oberfläche
    // den Unterschied zwischen «Browser sagt offline» und «Balken da, aber
    // nichts geht» kennt — in der Tiefgarage ist Letzteres der Normalfall.
    noteNetworkFailure()
    throw new ApiError(0, 'Keine Internetverbindung')
  } finally {
    if (timer !== null) clearTimeout(timer)
    if (mutating) endMutation()
  }
}

// Liest den Datei-Namen aus dem Content-Disposition-Header. Unterstuetzt
// sowohl filename="..." als auch das RFC-5987-Format filename*=utf-8''<urlencoded>,
// das FastAPI/Starlette automatisch verwenden, sobald der Name Leerzeichen
// oder Sonderzeichen enthaelt — z.B. "Einsatzplanung Gehlhaar Test KW 19.pdf".
export function parseDispositionFilename(disposition: string): string | null {
  const m5987 = disposition.match(/filename\*\s*=\s*([^']*)''([^;]+)/i)
  if (m5987) {
    try { return decodeURIComponent(m5987[2].trim()) } catch { /* fall through */ }
  }
  const mPlain = disposition.match(/filename\s*=\s*"?([^"]+?)"?(?:;|$)/i)
  return mPlain ? mPlain[1] : null
}

// `headers` wird mitgegeben, weil manche Downloads Metadaten im Header
// transportieren (z.B. X-Export-Truncated beim Error-Log-CSV). Cross-Origin
// sind dort nur Header sichtbar, die in `expose_headers` der CORSMiddleware
// stehen (agents/app.py).
export async function apiBlobFetch(
  path: string,
  /** Optional ein JSON-Body: dann POST (Rechnungsvorschau, WF-51). */
  jsonBody?: unknown,
): Promise<{ blob: Blob; filename: string; headers: Headers }> {
  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      credentials: 'include',
      headers: {
        ...kontoHeader(path),
        ...(jsonBody === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(jsonBody === undefined ? {} : {
        method: 'POST',
        body: JSON.stringify(jsonBody),
      }),
    })

    if (!res.ok) {
      const { text, code } = await parseErrorDetail(res)
      if (handleExpiredSession(res.status, text, path)) {
        throw new ApiError(res.status, 'Sitzung abgelaufen')
      }
      meldeFehlendeBestaetigung(res.status, code, text)
      throw new ApiError(res.status, text, code)
    }

    const disposition = res.headers.get('Content-Disposition') ?? ''
    const filename = parseDispositionFilename(disposition) ?? 'download.pdf'

    return { blob: await res.blob(), filename, headers: res.headers }
  } catch (e) {
    if (e instanceof ApiError) throw e
    throw new ApiError(0, 'Keine Internetverbindung')
  }
}

/**
 * Wie `apiFetch`, nur dass die Antwort **Text** ist und kein JSON.
 *
 * Gibt es für genau einen Fall: HTML, das anschliessend in einem `<iframe
 * srcdoc>` landet (Newsletter-Vorschau). Warum nicht einfach die URL in
 * `<iframe src>`? Weil das Backend auf jeder Antwort `X-Frame-Options: DENY`
 * setzt — der Browser weigert sich dann, das Dokument im Rahmen anzuzeigen,
 * und übrig bleibt eine graue Fläche. Die Kopfzeile lockern hiesse, den
 * Clickjacking-Schutz der ganzen API für eine Vorschau aufzuweichen; sie über
 * den Client zu holen kostet nichts und lässt ihn, wo er ist.
 */
export async function apiTextFetch(path: string): Promise<string> {
  try {
    const res = await fetch(`${BASE_URL}${path}`, { credentials: 'include', headers: kontoHeader(path) })
    if (!res.ok) {
      const { text, code } = await parseErrorDetail(res)
      if (handleExpiredSession(res.status, text, path)) {
        throw new ApiError(res.status, 'Sitzung abgelaufen')
      }
      meldeFehlendeBestaetigung(res.status, code, text)
      throw new ApiError(res.status, text, code)
    }
    return await res.text()
  } catch (e) {
    if (e instanceof ApiError) throw e
    throw new ApiError(0, 'Keine Internetverbindung')
  }
}

/** Bis wann die Antwort-Header des Chat-Streams da sein müssen. Der Server
 *  schickt sie, bevor das Modell zu schreiben beginnt; 20 s deckt eine zähe
 *  Leitung, ohne den Monteur im Funkloch eine Minute warten zu lassen. */
export const STREAM_CONNECT_TIMEOUT_MS = 20_000

/**
 * SSE-Streaming-Fetch. Öffnet einen POST-Request gegen `path`, parst SSE-Events
 * (`data: <json>\n\n`) und yieldet das geparste Objekt pro Event.
 *
 * Das Backend muss `text/event-stream` zurückliefern. Bei 4xx/5xx wird ApiError
 * geworfen — der Caller kann dann auf nicht-streamendes apiFetch zurückfallen.
 */
export async function* apiStreamFetch(
  path: string,
  body: unknown,
  connectTimeoutMs: number = STREAM_CONNECT_TIMEOUT_MS,
): AsyncGenerator<Record<string, unknown>, void, void> {
  // Der Deckel gilt nur bis zu den Antwort-Headern — der Stream selbst darf so
  // lange laufen, wie das Modell schreibt. Ohne ihn hängt der Chat im Funkloch
  // minutenlang im Spinner, und der Ausweg ins Offline-Formular kommt nie.
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), connectTimeoutMs)
  let res: Response
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method: 'POST',
      credentials: 'include',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        ...kontoHeader(path),
      },
      body: JSON.stringify(body),
    })
  } catch {
    // Wie in apiFetch: der Fehlschlag muss bei `connectionHealth` ankommen. Sonst
    // erfährt die Oberfläche nie, dass der Chat nicht durchkommt, und der Knopf
    // «Kein Durchkommen? Rapport ohne Netz erfassen» erscheint in der Tiefgarage
    // (Browser meldet online) nie (docs/specs/offline-modus.md §4.5.2).
    noteNetworkFailure()
    throw new ApiError(0, 'Keine Internetverbindung')
  } finally {
    clearTimeout(timer)
  }
  // Ein POST kommt nie aus dem SW-Cache — jede Antwort beweist die Leitung.
  noteRequestSuccess()

  if (!res.ok) {
    const { text, code } = await parseErrorDetail(res)
    if (handleExpiredSession(res.status, text, path)) {
      throw new ApiError(res.status, 'Sitzung abgelaufen')
    }
    meldeFehlendeBestaetigung(res.status, code, text)
    throw new ApiError(res.status, text, code)
  }

  if (!res.body) {
    throw new ApiError(0, 'Stream nicht verfügbar')
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder('utf-8')
  let buf = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buf += decoder.decode(value, { stream: true })
      // SSE events sind durch \n\n getrennt; jede Zeile beginnt mit "data: "
      let boundary = buf.indexOf('\n\n')
      while (boundary !== -1) {
        const raw = buf.slice(0, boundary)
        buf = buf.slice(boundary + 2)
        const dataLines = raw
          .split('\n')
          .filter(l => l.startsWith('data:'))
          .map(l => l.slice(5).trimStart())
        if (dataLines.length > 0) {
          const payload = dataLines.join('\n')
          try {
            yield JSON.parse(payload) as Record<string, unknown>
          } catch {
            // Malformed event — überspringen
          }
        }
        boundary = buf.indexOf('\n\n')
      }
    }
  } finally {
    try {
      reader.releaseLock()
    } catch {
      // Der Reader kann bereits freigegeben sein (Abbruch, Netzwerkfehler) —
      // das Aufraeumen darf den urspruenglichen Fehler nicht ueberdecken.
    }
  }
}

// Multipart-Gegenstück zu apiFetch — `T` bedeutet dasselbe (erwartete Antwortform).
export async function apiFormFetch<T = unknown>(path: string, form: FormData, method: 'POST' | 'PUT' = 'POST'): Promise<T> {
  // No Content-Type header — browser sets it with the multipart boundary
  beginMutation()
  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      method,
      credentials: 'include',
      headers: kontoHeader(path),
      body: form,
    })
    // Wie apiFetch: ein durchgekommenes POST beweist die Leitung.
    noteRequestSuccess()

    if (!res.ok) {
      const { text, code } = await parseErrorDetail(res)
      if (handleExpiredSession(res.status, text, path)) {
        throw new ApiError(res.status, 'Sitzung abgelaufen')
      }
      meldeFehlendeBestaetigung(res.status, code, text)
      throw new ApiError(res.status, text, code)
    }

    return res.json()
  } catch (e) {
    if (e instanceof ApiError) throw e
    // Sprachnachricht und Fotos: derselbe Fehlschlag wie in apiFetch, also
    // auch dieselbe Meldung an `connectionHealth`.
    noteNetworkFailure()
    throw new ApiError(0, 'Keine Internetverbindung')
  } finally {
    endMutation()
  }
}
