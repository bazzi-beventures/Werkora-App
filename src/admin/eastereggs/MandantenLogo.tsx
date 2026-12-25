// Das Mandantenlogo oben rechts in der Admin-App — und in der Weihnachtszeit
// die Weihnachts-Eier daran (Feature `eastereggs`, Spec
// docs/specs/eastereggs.md §8): Mütze, Adventskerzen, Sprechblase, Schnee,
// am 24./25. Dezember der Rentierschlitten, an Silvester/Neujahr Feuerwerk.
//
// Ohne Weihnachten (Flag aus, Parameter aus oder ausserhalb 1. Advent bis
// 26. Dezember, ausser dem Feuerwerk an Silvester/Neujahr) rendert die Komponente genau das alte <img> und sonst nichts.
// Anders als Konfetti und Geldregen gilt das für alle Admin-Rollen: hier ist
// keine Geschäftszahl im Spiel, und es braucht keinen Endpunkt.
//
// Mütze und Kerzen werden ins Logo gerendert, in seiner eigenen Farbe
// (logoDeko.ts) — Lucas Vorgabe nach der ersten Fassung (2026-12-07).

import { useCallback, useEffect, useRef, useState } from 'react'
import { UserInfo } from '../../api/auth'
import { getFeature } from '../../api/modules'
import { brennendeKerzen, istWeihnachtszeit, tagesSchluessel } from './advent'
import type { RunHandle } from './particles'
import { renderLogoMitDeko, type DekoBild } from './logoDeko'
import { hinweisGezeigt, merkeHinweis } from './seen'
import { szeneHeute, useFesttagsSzene } from './useFesttagsSzene'
import { lassSchneien, mehrSchnee } from './snow'
import './weihnachten.css'

/** Parameter des Flags `eastereggs`. Fehlt einer (älterer Server), gilt er als an. */
interface EggConfig {
  enabled?: boolean
  weihnachtsmuetze?: boolean
  adventskerzen?: boolean
  sprechblase?: boolean
  schneeflocken?: boolean
  schlitten?: boolean
  feuerwerk?: boolean
}

/** So lange steht die Sprechblase, wenn niemand klickt. */
const BLASE_MS = 12_000
/** So lange fällt ein Schneefall ungefähr; danach startet ein Klick neu. */
const SCHNEE_MS = 7_000

function bewegungReduziert(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

interface Props {
  user: UserInfo
  logoUrl: string
  tenantName: string
  /** Nur für Tests: das «heute» der Weihnachtszeit. */
  jetzt?: Date
}

export default function MandantenLogo({ user, logoUrl, tenantName, jetzt }: Props) {
  const [logoFehler, setLogoFehler] = useState(false)
  const heute = jetzt ?? new Date()
  const cfg = getFeature<EggConfig>(user, 'eastereggs')
  const saison = !!cfg?.enabled && istWeihnachtszeit(heute)
  const an = (k: keyof EggConfig) => saison && cfg?.[k] !== false
  // Schlitten und Feuerwerk hängen an ihren Festtagen, nicht an der
  // Weihnachtszeit: das Feuerwerk (31.12./1.1.) liegt nach deren Ende.
  const festAn = (k: keyof EggConfig) => !!cfg?.enabled && cfg?.[k] !== false

  const muetze = an('weihnachtsmuetze')
  const kerzen = an('adventskerzen') ? brennendeKerzen(heute) : 0
  const ruhig = bewegungReduziert()
  const schnee = an('schneeflocken') && !ruhig
  const szene = ruhig ? null : szeneHeute(heute, festAn('schlitten'), festAn('feuerwerk'))
  const blaseErlaubt = an('sprechblase') && schnee
  const tag = tagesSchluessel(heute)
  const userId = user.authorized_user_id

  const [deko, setDeko] = useState<DekoBild | null>(null)
  const dekoAn = muetze || kerzen > 0 || schnee || szene !== null

  // Logo mit CORS-Freigabe nachladen und mit Mütze/Kerzen neu zeichnen. Bis es
  // fertig ist (oder wenn es nicht geht), steht das unveränderte Logo da.
  useEffect(() => {
    if (!dekoAn || !logoUrl) return
    let aktiv = true
    const bild = new Image()
    bild.crossOrigin = 'anonymous'
    bild.onload = () => { if (aktiv) setDeko(renderLogoMitDeko(bild, { muetze, kerzen })) }
    // Eigener Cache-Eintrag: das sichtbare <img> hat das Logo schon OHNE
    // CORS-Kopf geladen, und diese Antwort darf der Browser hier nicht wiederverwenden.
    bild.src = `${logoUrl}${logoUrl.includes('?') ? '&' : '?'}deko=1`
    return () => { aktiv = false }
  }, [dekoAn, logoUrl, muetze, kerzen])

  const [blase, setBlase] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const szeneRef = useRef<{ handle: RunHandle; seit: number } | null>(null)
  const farbeRef = useRef<string | null>(null)
  useEffect(() => { farbeRef.current = deko?.farbe ?? null }, [deko])

  // Sprechblase einmal am Tag je Konto, gleich nach dem Anmelden bzw. Öffnen.
  useEffect(() => {
    if (!blaseErlaubt || hinweisGezeigt(userId, tag)) return
    merkeHinweis(userId, tag)
    setBlase(true)
    const t = window.setTimeout(() => setBlase(false), BLASE_MS)
    return () => window.clearTimeout(t)
  }, [blaseErlaubt, userId, tag])

  useEffect(() => () => szeneRef.current?.handle.stop(), [])

  // Klick irgendwohin (ausser aufs Logo, das wirft nach) oder Escape beendet
  // den Schnee sofort — Lucas Wunsch. Der Klick selbst geht normal weiter.
  const knopfRef = useRef<HTMLButtonElement | null>(null)
  const [schneit, setSchneit] = useState(false)
  useEffect(() => {
    if (!schneit) return
    const beenden = () => {
      szeneRef.current?.handle.stop()
      szeneRef.current = null
      setSchneit(false)
    }
    const onPointer = (ev: PointerEvent) => {
      if (knopfRef.current?.contains(ev.target as Node)) return
      beenden()
    }
    const onKey = (ev: KeyboardEvent) => { if (ev.key === 'Escape') beenden() }
    window.addEventListener('pointerdown', onPointer, true)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onPointer, true)
      window.removeEventListener('keydown', onKey)
    }
  }, [schneit])

  const festCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const starteSzene = useFesttagsSzene({ art: szene, heute, userId, canvasRef: festCanvasRef, farbeRef })

  const schneien = useCallback(() => {
    setBlase(false)
    starteSzene()
    // An Silvester ersetzt das Feuerwerk den Schnee, sonst kommt er dazu.
    if (szene === 'feuerwerk' || !schnee) return
    const canvas = canvasRef.current
    if (!canvas) return
    const laufend = szeneRef.current
    if (laufend && Date.now() - laufend.seit < SCHNEE_MS) {
      mehrSchnee(laufend.handle, canvas, farbeRef.current)
      return
    }
    laufend?.handle.stop()
    szeneRef.current = { handle: lassSchneien(canvas, farbeRef.current), seit: Date.now() }
    setSchneit(true)
  }, [starteSzene, szene, schnee])

  if (!logoUrl || logoFehler) return null

  const gerendert = deko && (muetze || kerzen > 0) ? deko : null
  const img = (
    <img
      className="admin-content-logo"
      src={gerendert?.src ?? logoUrl}
      alt={tenantName}
      onError={() => setLogoFehler(true)}
      style={gerendert ? {
        // Die Mütze ragt über das Logo hinaus: das Bild wird um diesen Teil
        // höher und rutscht um ihn nach oben, das Logo selbst bleibt, wo es war.
        height: `calc(var(--xmas-h) * ${gerendert.skala.toFixed(3)})`,
        marginTop: `calc(var(--xmas-h) * ${(1 - gerendert.skala).toFixed(3)})`,
      } : undefined}
    />
  )
  if (!dekoAn) return img

  return (
    <div className="xmas-logo">
      {schnee || szene ? (
        <button
          ref={knopfRef}
          type="button"
          className="xmas-logo-knopf"
          onClick={schneien}
          aria-label={szene === 'feuerwerk' ? 'Feuerwerk zünden' : 'Schnee fallen lassen'}
          title="Klick mich"
        >
          {img}
        </button>
      ) : (
        <span className="xmas-logo-knopf">{img}</span>
      )}
      {blase && (
        <button type="button" className="xmas-blase" onClick={schneien}>
          Psst … klick mal aufs Logo ❄
        </button>
      )}
      {schnee && <canvas ref={canvasRef} className="xmas-schnee" aria-hidden="true" />}
      {szene && <canvas ref={festCanvasRef} className="xmas-schnee" aria-hidden="true" />}
    </div>
  )
}
