// Schneeflocken beim Klick aufs Mandantenlogo (Weihnachts-Ei).
//
// Dieselbe Partikel-Mechanik wie Konfetti und Geldregen (particles.ts), nur
// langsam: kaum Schwerkraft, dafür ein seitliches Pendeln, das beim Zeichnen
// aus der Spin-Phase entsteht — die Physik bleibt so die gemeinsame.
//
// Farbe: die des Mandantenlogos (logoDeko.ts), dazu Weiss. Die weissen Flocken
// tragen einen Rand in der Logofarbe, sonst verschwinden sie im hellen Theme
// auf weissem Grund. Ohne Logofarbe das Werkora-Blau.

import { Particle, rand, runScene, type RunHandle } from './particles'

const WEISS = '#FFFFFF'
const ERSATZ = '#3081AB'

interface Flocke extends Particle {
  r: number
  weiss: boolean
  farbe: string
  pendel: number
}

function flocke(w: number, spawnAt: number, farbe: string): Flocke {
  return {
    x: rand(-20, w + 20),
    y: rand(-60, -10),
    vx: rand(-15, 15),
    vy: rand(45, 110),
    rot: rand(0, Math.PI),
    vrot: rand(-1.2, 1.2),
    spin: rand(0, Math.PI * 2),
    vspin: rand(1, 2.4),
    spawnAt,
    age: 0,
    r: rand(4, 11),
    weiss: Math.random() < 0.5,
    farbe,
    pendel: rand(10, 28),
  }
}

/** Ein Schneefall: `anzahl` Flocken, über `dauer` Sekunden verteilt. */
export function schneefall(w: number, farbe: string | null = null, anzahl = 140, dauer = 3): Flocke[] {
  const out: Flocke[] = []
  for (let i = 0; i < anzahl; i++) out.push(flocke(w, rand(0, dauer), farbe ?? ERSATZ))
  return out
}

function zeichneFlocke(ctx: CanvasRenderingContext2D, p: Particle) {
  const f = p as Flocke
  ctx.save()
  ctx.translate(f.x + Math.sin(f.spin) * f.pendel, f.y)
  ctx.rotate(f.rot)
  ctx.lineCap = 'round'
  // Sechs Arme mit je zwei Ästchen — ab 4 px Radius als Kristall erkennbar.
  const arme = () => {
    ctx.beginPath()
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i
      const cx = Math.cos(a)
      const cy = Math.sin(a)
      ctx.moveTo(0, 0)
      ctx.lineTo(cx * f.r, cy * f.r)
      const ax = cx * f.r * 0.55
      const ay = cy * f.r * 0.55
      for (const s of [-1, 1]) {
        const b = a + s * 0.7
        ctx.moveTo(ax, ay)
        ctx.lineTo(ax + Math.cos(b) * f.r * 0.32, ay + Math.sin(b) * f.r * 0.32)
      }
    }
    ctx.stroke()
  }
  if (f.weiss) {
    ctx.strokeStyle = f.farbe
    ctx.globalAlpha = 0.55
    ctx.lineWidth = 3
    arme()
    ctx.globalAlpha = 1
  }
  ctx.strokeStyle = f.weiss ? WEISS : f.farbe
  ctx.lineWidth = 1.6
  arme()
  ctx.restore()
}

const OPTIONEN = { gravity: 14, drag: 0.995, maxParticles: 450 }

/** Startet den Schneefall auf dem Canvas. */
export function lassSchneien(canvas: HTMLCanvasElement, farbe: string | null = null): RunHandle {
  return runScene(canvas, schneefall(canvas.clientWidth || 1200, farbe), zeichneFlocke, OPTIONEN)
}

/** Noch ein Klick: neue Flocken kommen zum laufenden Schnee dazu. */
export function mehrSchnee(handle: RunHandle, canvas: HTMLCanvasElement, farbe: string | null = null): void {
  handle.add(schneefall(canvas.clientWidth || 1200, farbe, 90, 1.5))
}
