// Rentierschlitten über der Admin-App — das Weihnachts-Ei für den 24. und
// 25. Dezember (Feature `eastereggs`, Parameter `schlitten`, Spec
// docs/specs/eastereggs.md §8.1).
//
// Zwei Rentiere ziehen einen Schlitten mit Samichlaus und Sack einmal quer über
// den oberen Teil des Bildschirms, hinter sich ein Schweif aus Sternchen. Alles
// in der Farbe des Mandantenlogos (logoDeko.ts) — Lucas Vorgabe für die
// Weihnachts-Eier: keine fremden Farben, ein Bild aus einem Guss.
//
// Gezeichnet wird als Silhouette direkt aufs Overlay-Canvas des Schnees; die
// Bahn ist eine reine Funktion der Zeit (`schlittenBahn`), damit sie prüfbar
// bleibt und die Vorschau jeden Augenblick zeigen kann.

import { fitCanvas, leeren, rand } from './particles'

const ERSATZ = '#3081AB'
/** So lange braucht der Schlitten von links nach rechts. */
export const FLUG_S = 6.5
/** So lange leuchtet ein Sternchen des Schweifs nach. */
const STERN_S = 1.4

export interface Lage { x: number; y: number; neigung: number }

/**
 * Wo der Schlitten zur Zeit `t` (s) ist, bei Fensterbreite `w` und -höhe `h`.
 * Von links ausserhalb nach rechts ausserhalb, im oberen Viertel, in einer
 * sanften Welle, leicht steigend; `neigung` folgt der Steigung der Bahn.
 */
export function schlittenBahn(t: number, w: number, h: number, laenge: number): Lage {
  const p = Math.min(1, Math.max(0, t / FLUG_S))
  const x = -laenge + p * (w + laenge * 2)
  const y0 = h * 0.24
  const welle = (q: number) => y0 - q * h * 0.08 + Math.sin(q * Math.PI * 2.2) * h * 0.035
  const y = welle(p)
  const dy = welle(Math.min(1, p + 0.01)) - welle(Math.max(0, p - 0.01))
  const dx = (w + laenge * 2) * 0.02
  return { x, y, neigung: Math.atan2(dy, dx) }
}

/** Ein Rentier, Kopf nach rechts, (0, 0) = links oben, Höhe ~ 26 Einheiten. */
function rentier(ctx: CanvasRenderingContext2D, phase: number) {
  ctx.beginPath()
  ctx.ellipse(10, 18, 9.5, 4.4, -0.08, 0, Math.PI * 2) // Rumpf
  ctx.fill()
  ctx.beginPath() // Hals
  ctx.moveTo(15, 15.5)
  ctx.quadraticCurveTo(18.5, 12, 20, 7.5)
  ctx.lineTo(23, 8.5)
  ctx.quadraticCurveTo(21, 15, 18.5, 19)
  ctx.closePath()
  ctx.fill()
  ctx.beginPath() // Kopf
  ctx.ellipse(23.2, 8.2, 4, 2.3, 0.25, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath() // Ohr, Schwanz
  ctx.moveTo(20.2, 6.6); ctx.lineTo(18.4, 5.2); ctx.lineTo(20.6, 5.6)
  ctx.moveTo(0.8, 16.5); ctx.lineTo(-2, 14.6); ctx.lineTo(0.4, 18.2)
  ctx.fill()
  ctx.lineWidth = 1.3 // Geweih
  ctx.beginPath()
  ctx.moveTo(21, 6.5); ctx.quadraticCurveTo(19.5, 2, 16, 0.5)
  ctx.moveTo(19.8, 3.2); ctx.lineTo(21.4, 0.2)
  ctx.moveTo(18, 1.4); ctx.lineTo(18.4, -1.4)
  ctx.moveTo(22, 6.2); ctx.quadraticCurveTo(22.5, 2.5, 25, 1)
  ctx.stroke()
  // Beine im Galopp: vorne und hinten gegenläufig, je zwei leicht versetzt.
  ctx.lineWidth = 1.8
  ctx.beginPath()
  const bein = (bx: number, winkel: number) => {
    const kx = bx + Math.sin(winkel) * 4, ky = 25
    ctx.moveTo(bx, 20.5)
    ctx.lineTo(kx, ky - 1.5)
    ctx.lineTo(kx + Math.sin(winkel) * 2.4, ky + 1.5)
  }
  const s = Math.sin(phase)
  bein(16, 0.9 + s * 0.6); bein(14.5, 0.6 + s * 0.7)
  bein(5.5, -0.9 - s * 0.6); bein(4, -0.6 - s * 0.7)
  ctx.stroke()
}

/** Schlitten mit Samichlaus und Sack, Kufe vorne eingerollt; Breite ~ 36. */
function schlitten(ctx: CanvasRenderingContext2D) {
  ctx.beginPath() // Sack hinter dem Samichlaus
  ctx.ellipse(8, 15, 6.2, 7, -0.2, 0, Math.PI * 2)
  ctx.moveTo(6, 8.5); ctx.lineTo(4.5, 5.5); ctx.lineTo(8.5, 7.5)
  ctx.fill()
  ctx.beginPath() // Samichlaus: Rumpf, Kopf, Mütze mit Bommel
  ctx.ellipse(19.5, 16, 5.2, 6.2, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(20.5, 7.6, 3.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(17, 6.2); ctx.lineTo(24, 5.6); ctx.quadraticCurveTo(20, 0, 14.5, 1.8)
  ctx.closePath()
  ctx.fill()
  ctx.beginPath()
  ctx.arc(14, 2.2, 1.4, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath() // Arm mit Zügel nach vorne
  ctx.lineWidth = 2.2
  ctx.moveTo(21, 13); ctx.lineTo(26, 16)
  ctx.stroke()
  ctx.beginPath() // Kasten: hinten hoch geschwungen, vorne tief
  ctx.moveTo(1.5, 30)
  ctx.lineTo(28, 30)
  ctx.quadraticCurveTo(33.5, 30, 33.5, 23)
  ctx.lineTo(30, 21)
  ctx.lineTo(9, 21)
  ctx.quadraticCurveTo(6, 13, 0.5, 14.5)
  ctx.quadraticCurveTo(-1, 23, 1.5, 30)
  ctx.closePath()
  ctx.fill()
  ctx.lineWidth = 2 // Kufe mit Streben, vorne eingerollt
  ctx.beginPath()
  ctx.moveTo(6, 30); ctx.lineTo(6, 35)
  ctx.moveTo(24, 30); ctx.lineTo(24, 35)
  ctx.moveTo(-2, 35)
  ctx.lineTo(32, 35)
  ctx.quadraticCurveTo(38, 35, 38, 30.5)
  ctx.quadraticCurveTo(38, 27.5, 35.5, 28.5)
  ctx.stroke()
}

/** Länge des ganzen Gespanns in Einheiten (Schlitten bis Geweih des vorderen Tiers). */
const GESPANN = 100

/**
 * Das ganze Gespann; (x, y) = Mitte der Kufe am Schlittenende, `s` = Höhe des
 * Schlittens in Pixeln, `phase` = Galopp. Zügel vom Samichlaus zu beiden Tieren.
 */
export function zeichneGespann(
  ctx: CanvasRenderingContext2D, x: number, y: number, s: number, farbe: string,
  phase: number, neigung = 0,
) {
  const k = s / 36
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(neigung)
  ctx.scale(k, k)
  ctx.translate(0, -36)
  ctx.fillStyle = farbe
  ctx.strokeStyle = farbe
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  schlitten(ctx)
  const tiere: Array<[number, number, number]> = [[44, 6, 0], [72, 1, 1.4]]
  ctx.lineWidth = 0.9 // Zügel
  ctx.beginPath()
  for (const [tx, ty] of tiere) {
    ctx.moveTo(26, 16)
    ctx.quadraticCurveTo((26 + tx + 18) / 2, ty + 20, tx + 17, ty + 15)
  }
  ctx.stroke()
  for (const [tx, ty, versatz] of tiere) {
    ctx.save()
    ctx.translate(tx, ty)
    rentier(ctx, phase + versatz)
    ctx.restore()
  }
  ctx.restore()
}

interface Funke { x: number; y: number; vx: number; vy: number; alter: number; r: number; hell: boolean }

function stern(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const rr = i % 2 === 0 ? r : r * 0.38
    const w = -Math.PI / 2 + (i * Math.PI) / 4
    if (i === 0) ctx.moveTo(x + Math.cos(w) * rr, y + Math.sin(w) * rr)
    else ctx.lineTo(x + Math.cos(w) * rr, y + Math.sin(w) * rr)
  }
  ctx.closePath()
  ctx.fill()
}

export interface Szene {
  /** Zeichnet den Zustand zur Zeit `t` (s); `false`, wenn die Szene vorbei ist. */
  schritt: (ctx: CanvasRenderingContext2D, t: number, dt: number) => boolean
}

/** Die Schlittenfahrt als Szene für Fensterbreite `w` und -höhe `h`. */
export function schlittenSzene(w: number, h: number, farbe: string | null): Szene {
  const f = farbe ?? ERSATZ
  const s = Math.max(38, Math.min(84, w / 17))
  const laenge = (s / 36) * GESPANN
  let funken: Funke[] = []
  let nachschub = 0
  return {
    schritt(ctx, t, dt) {
      const lage = schlittenBahn(t, w, h, laenge)
      const fliegt = t < FLUG_S
      if (fliegt) {
        nachschub += dt * 38
        for (; nachschub >= 1; nachschub--) {
          funken.push({
            x: lage.x + rand(-4, 4), y: lage.y - s * 0.1 + rand(-s * 0.15, s * 0.1),
            vx: rand(-40, -10), vy: rand(-8, 22), alter: 0, r: rand(1.6, 4.2), hell: Math.random() < 0.45,
          })
        }
      }
      funken = funken.filter((p) => (p.alter += dt) < STERN_S)
      for (const p of funken) {
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.vy += 18 * dt
        const a = 1 - p.alter / STERN_S
        ctx.globalAlpha = a
        ctx.fillStyle = f
        stern(ctx, p.x, p.y, p.r * (0.6 + a * 0.6))
        if (p.hell) {
          ctx.fillStyle = '#FFFFFF'
          stern(ctx, p.x, p.y, p.r * 0.45)
        }
      }
      ctx.globalAlpha = 1
      if (fliegt) zeichneGespann(ctx, lage.x, lage.y, s, f, t * 13, lage.neigung)
      return fliegt || funken.length > 0
    },
  }
}

export interface Lauf { stop: () => void }

/** Spielt eine Szene auf dem Overlay-Canvas ab, bis sie vorbei ist. */
export function spieleSzene(
  canvas: HTMLCanvasElement, baue: (w: number, h: number) => Szene, fertig?: () => void,
): Lauf {
  const ctx = fitCanvas(canvas)
  if (!ctx) return { stop: () => {} }
  const szene = baue(canvas.clientWidth || 1200, canvas.clientHeight || 800)
  let raf = 0, last = 0, t = 0, aus = false
  const frame = (ts: number) => {
    if (aus) return
    const dt = last ? Math.min((ts - last) / 1000, 0.05) : 0.016
    last = ts
    t += dt
    leeren(ctx, canvas)
    if (szene.schritt(ctx, t, dt)) raf = requestAnimationFrame(frame)
    else { leeren(ctx, canvas); fertig?.() }
  }
  raf = requestAnimationFrame(frame)
  return {
    stop: () => {
      aus = true
      cancelAnimationFrame(raf)
      leeren(ctx, canvas)
    },
  }
}

/** Startet die Schlittenfahrt. */
export function lassSchlittenFliegen(canvas: HTMLCanvasElement, farbe: string | null, fertig?: () => void): Lauf {
  return spieleSzene(canvas, (w, h) => schlittenSzene(w, h, farbe), fertig)
}
