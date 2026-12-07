// Das Mandantenlogo oben rechts in der Admin-App — und in der Weihnachtszeit
// die vier Weihnachts-Eier daran (Feature `eastereggs`, Spec
// docs/specs/eastereggs.md §8): Mütze, Adventskerzen, Sprechblase, Schnee.
//
// Ohne Weihnachten (Flag aus, Parameter aus oder ausserhalb 1. Advent bis
// 6. Januar) rendert die Komponente genau das alte <img> und sonst nichts.
// Anders als Konfetti und Geldregen gilt das für alle Admin-Rollen: hier ist
// keine Geschäftszahl im Spiel, und es braucht keinen Endpunkt.
//
// Farben nach Lucas Weihnachtsvorgabe: Rot und Gold, kein Grün.

import { useCallback, useEffect, useRef, useState } from 'react'
import { UserInfo } from '../../api/auth'
import { getFeature } from '../../api/modules'
import { brennendeKerzen, istWeihnachtszeit, tagesSchluessel } from './advent'
import type { RunHandle } from './particles'
import { hinweisGezeigt, merkeHinweis } from './seen'
import { lassSchneien, mehrSchnee } from './snow'
import './weihnachten.css'

/** Parameter des Flags `eastereggs`. Fehlt einer (älterer Server), gilt er als an. */
interface EggConfig {
  enabled?: boolean
  weihnachtsmuetze?: boolean
  adventskerzen?: boolean
  sprechblase?: boolean
  schneeflocken?: boolean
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

  const muetze = an('weihnachtsmuetze')
  const kerzen = an('adventskerzen') ? brennendeKerzen(heute) : 0
  const schnee = an('schneeflocken') && !bewegungReduziert()
  const blaseErlaubt = an('sprechblase') && schnee
  const tag = tagesSchluessel(heute)
  const userId = user.authorized_user_id

  const [blase, setBlase] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const szeneRef = useRef<{ handle: RunHandle; seit: number } | null>(null)

  // Sprechblase einmal am Tag je Konto, gleich nach dem Anmelden bzw. Öffnen.
  useEffect(() => {
    if (!blaseErlaubt || hinweisGezeigt(userId, tag)) return
    merkeHinweis(userId, tag)
    setBlase(true)
    const t = window.setTimeout(() => setBlase(false), BLASE_MS)
    return () => window.clearTimeout(t)
  }, [blaseErlaubt, userId, tag])

  useEffect(() => () => szeneRef.current?.handle.stop(), [])

  const schneien = useCallback(() => {
    setBlase(false)
    const canvas = canvasRef.current
    if (!canvas) return
    const laufend = szeneRef.current
    if (laufend && Date.now() - laufend.seit < SCHNEE_MS) {
      mehrSchnee(laufend.handle, canvas)
      return
    }
    laufend?.handle.stop()
    szeneRef.current = { handle: lassSchneien(canvas), seit: Date.now() }
  }, [])

  if (!logoUrl || logoFehler) return null

  const img = (
    <img
      className="admin-content-logo"
      src={logoUrl}
      alt={tenantName}
      onError={() => setLogoFehler(true)}
    />
  )
  if (!muetze && kerzen === 0 && !schnee) return img

  const logo = (
    <>
      {img}
      {muetze && <Muetze />}
    </>
  )

  return (
    <div className="xmas-logo">
      {kerzen > 0 && <Adventskerzen brennend={kerzen} />}
      {schnee ? (
        <button
          type="button"
          className="xmas-logo-knopf"
          onClick={schneien}
          aria-label="Schnee fallen lassen"
          title="Klick mich"
        >
          {logo}
        </button>
      ) : (
        <span className="xmas-logo-knopf">{logo}</span>
      )}
      {blase && (
        <button type="button" className="xmas-blase" onClick={schneien}>
          Psst … klick mal aufs Logo ❄
        </button>
      )}
      {schnee && <canvas ref={canvasRef} className="xmas-schnee" aria-hidden="true" />}
    </div>
  )
}

function Muetze() {
  return (
    <svg className="xmas-muetze" viewBox="0 0 40 32" aria-hidden="true" focusable="false">
      <path d="M6 24 C10 12 20 3 33 6 C30 10 28.5 16 30 23 Z" className="xmas-rot" />
      <path d="M14 22 C17 14 23 9 30 8" className="xmas-falte" strokeWidth="1.4" opacity="0.5" />
      <rect x="3" y="20.5" width="30" height="8" rx="4" className="xmas-gold" />
      <rect x="3" y="20.5" width="30" height="3" rx="1.5" className="xmas-gold-hell" opacity="0.7" />
      <circle cx="34" cy="7" r="4.6" className="xmas-gold-hell" />
      <circle cx="32.8" cy="5.8" r="1.6" className="xmas-glanz" />
    </svg>
  )
}

/** Vier rote Kerzen auf goldenem Band; `brennend` von links an angezündet. */
function Adventskerzen({ brennend }: { brennend: number }) {
  return (
    <svg
      className="xmas-kerzen"
      viewBox="0 0 48 34"
      role="img"
      aria-label={`${brennend}. Advent`}
    >
      <rect x="1" y="28" width="46" height="5" rx="2.5" className="xmas-gold" />
      {[0, 1, 2, 3].map((i) => {
        const x = 4 + i * 11
        const an = i < brennend
        return (
          <g key={i}>
            <rect x={x} y="13" width="7" height="15" rx="1.5" className="xmas-rot" />
            <rect x={x + 1} y="13" width="1.8" height="15" className="xmas-rot-hell" opacity="0.6" />
            <line x1={x + 3.5} y1="13" x2={x + 3.5} y2="10.5" className="xmas-docht" strokeWidth="0.9" />
            {an && (
              <g className="xmas-flamme" data-testid="kerze-brennt">
                <ellipse cx={x + 3.5} cy="7.5" rx="2.6" ry="4.4" className="xmas-glut" opacity="0.55" />
                <ellipse cx={x + 3.5} cy="8" rx="1.5" ry="3" className="xmas-glut-kern" />
              </g>
            )}
          </g>
        )
      })}
    </svg>
  )
}
