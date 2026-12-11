// Feuerwerk über der Admin-App — das Silvester-Ei für den 31. Dezember und den
// 1. Januar (Feature `eastereggs`, Parameter `feuerwerk`, Spec
// docs/specs/eastereggs.md §8.1).
//
// Raketen steigen vom unteren Rand auf und zerplatzen zu Sternen aus Funken.
// Damit das auf dem hellen Admin-Grund leuchtet, dunkelt ein Nachthimmel die
// App kurz ab (nur das Overlay-Canvas, Klicks gehen durch) und hellt am Ende
// wieder auf. Farben: die des Mandantenlogos, eine hellere Stufe davon und
// Weiss — keine fremden Farben, wie bei den anderen Weihnachts-Eiern.
//
// Um Mitternacht (Neujahr) wird es ein grosses Feuerwerk mit Neujahrsgruss.

import { rand } from './particles'
import { spieleSzene, type Lauf, type Szene } from './schlitten'

const ERSATZ = '#3081AB'
const SCHWERKRAFT = 95
/** So lange leuchtet ein Funke nach dem Zerplatzen. */
const FUNKE_S = 1.7

/** Mischt eine Hex-Farbe mit Weiss; `anteil` 0 = Farbe, 1 = Weiss. */
export function aufhellen(hex: string, anteil: number): string {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16)
  if (Number.isNaN(n)) return '#FFFFFF'
  const mix = (c: number) => Math.round(c + (255 - c) * anteil).toString(16).padStart(2, '0')
  return `#${mix((n >> 16) & 255)}${mix((n >> 8) & 255)}${mix(n & 255)}`
}

interface Rakete { x: number; y: number; vy: number; start: number; zielY: number; farbe: string; geplatzt: boolean }
interface Funke { x: number; y: number; vx: number; vy: number; alter: number; farbe: string; glitzer: boolean }

export interface FeuerwerkOptionen {
  /** Anzahl Raketen. */
  raketen: number
  /** Über so viele Sekunden verteilt starten sie. */
  dauer: number
  /** Text in der Mitte (Neujahrsgruss), sonst nichts. */
  gruss?: string
}

/** Das Feuerwerk als Szene für Fensterbreite `w` und -höhe `h`. */
export function feuerwerkSzene(
  w: number, h: number, farbe: string | null, o: FeuerwerkOptionen = { raketen: 9, dauer: 4 },
): Szene {
  const f = farbe ?? ERSATZ
  // Auf dem Nachthimmel leuchtet die Logofarbe erst aufgehellt.
  const farben = [aufhellen(f, 0.2), aufhellen(f, 0.5), aufhellen(f, 0.78), '#FFFFFF']
  const raketen: Rakete[] = []
  for (let i = 0; i < o.raketen; i++) {
    const zielY = rand(h * 0.14, h * 0.42)
    const steig = rand(0.9, 1.25)
    raketen.push({
      x: rand(w * 0.12, w * 0.88), y: h + 10, vy: -(2 * (h + 10 - zielY)) / steig,
      start: i === 0 ? 0 : rand(0, o.dauer), zielY, farbe: farben[i % 3], geplatzt: false,
    })
  }
  let funken: Funke[] = []
  const nacht = o.dauer + FUNKE_S + 1.2

  const platzen = (r: Rakete) => {
    r.geplatzt = true
    const n = Math.round(rand(80, 110))
    const tempo = rand(190, 300) * Math.min(1.4, Math.max(0.7, w / 1300))
    const zweite = farben[(farben.indexOf(r.farbe) + 2) % farben.length]
    for (let i = 0; i < n; i++) {
      const winkel = (i / n) * Math.PI * 2 + rand(-0.05, 0.05)
      const v = tempo * (i % 3 === 0 ? rand(0.92, 1) : rand(0.3, 0.9))
      funken.push({
        x: r.x, y: r.y, vx: Math.cos(winkel) * v, vy: Math.sin(winkel) * v, alter: rand(0, 0.15),
        farbe: i % 3 === 0 ? zweite : r.farbe, glitzer: Math.random() < 0.3,
      })
    }
  }

  return {
    schritt(ctx, t, dt) {
      // Nachthimmel: 0,6 s einblenden, am Ende 1 s ausblenden.
      const himmel = Math.min(1, t / 0.6, Math.max(0, (nacht - t) / 1))
      if (himmel > 0) {
        const g = ctx.createLinearGradient(0, 0, 0, h)
        g.addColorStop(0, `rgba(6, 10, 26, ${0.9 * himmel})`)
        g.addColorStop(1, `rgba(14, 24, 48, ${0.78 * himmel})`)
        ctx.fillStyle = g
        ctx.fillRect(0, 0, w, h)
      }
      ctx.lineCap = 'round'
      for (const r of raketen) {
        if (r.geplatzt || t < r.start) continue
        r.vy += SCHWERKRAFT * 2.2 * dt
        r.y += r.vy * dt
        ctx.strokeStyle = aufhellen(r.farbe, 0.5)
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(r.x, r.y)
        ctx.lineTo(r.x + rand(-1, 1), r.y + 16)
        ctx.stroke()
        if (r.vy >= 0 || r.y <= r.zielY) platzen(r)
      }
      funken = funken.filter((p) => (p.alter += dt) < FUNKE_S)
      for (const p of funken) {
        const bremse = Math.pow(0.4, dt)
        p.vx *= bremse
        p.vy = p.vy * bremse + SCHWERKRAFT * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        const a = 1 - p.alter / FUNKE_S
        ctx.globalAlpha = p.glitzer ? a * (0.4 + 0.6 * Math.abs(Math.sin(p.alter * 30))) : a
        ctx.strokeStyle = p.farbe
        ctx.lineWidth = 2.6
        ctx.beginPath()
        ctx.moveTo(p.x, p.y)
        ctx.lineTo(p.x - p.vx * 0.07, p.y - p.vy * 0.07)
        ctx.stroke()
      }
      // Glühen: jeder Funke noch einmal breit und schwach, additiv.
      ctx.globalCompositeOperation = 'lighter'
      for (const p of funken) {
        ctx.globalAlpha = 0.18 * (1 - p.alter / FUNKE_S)
        ctx.fillStyle = p.farbe
        ctx.beginPath()
        ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      if (o.gruss && t > 0.8) {
        const a = Math.min(1, (t - 0.8) / 0.8, Math.max(0, (nacht - t) / 1))
        ctx.globalAlpha = a
        ctx.fillStyle = '#FFFFFF'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.font = `700 ${Math.round(Math.min(64, w / 14))}px system-ui, sans-serif`
        ctx.shadowColor = f
        ctx.shadowBlur = 24
        ctx.fillText(o.gruss, w / 2, h * 0.58)
        ctx.shadowBlur = 0
        ctx.globalAlpha = 1
      }
      return t < nacht
    },
  }
}

/** Ein Feuerwerk auf Klick: neun Raketen über vier Sekunden. */
export function zuendeFeuerwerk(canvas: HTMLCanvasElement, farbe: string | null, fertig?: () => void): Lauf {
  return spieleSzene(canvas, (w, h) => feuerwerkSzene(w, h, farbe), fertig)
}

/** Das grosse Neujahrsfeuerwerk mit Gruss. */
export function neujahrsFeuerwerk(
  canvas: HTMLCanvasElement, farbe: string | null, jahr: number, fertig?: () => void,
): Lauf {
  return spieleSzene(
    canvas,
    (w, h) => feuerwerkSzene(w, h, farbe, { raketen: 22, dauer: 8, gruss: `Es guets Neus ${jahr}!` }),
    fertig,
  )
}
