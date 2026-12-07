// Mütze und Adventskerzen IN das Mandantenlogo gerendert (Weihnachts-Eier,
// Spec docs/specs/eastereggs.md §8).
//
// Erste Fassung legte eine rot-goldene Mütze und vier rote Kerzen als eigene
// SVGs neben und über das Logo. Lucas Urteil (2026-12-07): «sieht nicht gut
// aus» — die Mütze soll im Logo drin sein, die Kerzen wirkten deplatziert, und
// beides soll die Farbe des Logos haben. Deshalb zeichnet diese Datei Logo,
// Mütze und Kerzen auf EIN Canvas und gibt ein Bild zurück: gleiche Farbe,
// gleiche Deckkraft, gleiche Skalierung — es ist ein Logo, nicht drei Teile.
//
// Die Farbe kommt aus dem Logo selbst (die häufigste kräftige Farbe seiner
// Pixel), nicht aus `brand_color`: die beiden stimmen nicht bei jedem Mandanten
// überein, und im dunklen Theme ist das Logo oft weiss.
//
// Geht etwas nicht (Canvas fehlt, Bild ohne CORS-Freigabe → «tainted»), kommt
// `null` zurück und es steht das unveränderte Logo da. Lieber keine Mütze als
// eine falsch sitzende.

export interface Rahmen { x: number; y: number; w: number; h: number }

/** Begrenzungsrahmen der sichtbaren Pixel (Alpha > 40) — Logos haben oft Rand. */
export function inhaltsRahmen(data: Uint8ClampedArray, w: number, h: number): Rahmen | null {
  let x0 = w, y0 = h, x1 = -1, y1 = -1
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 40) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }
}

const hex = (n: number) => Math.round(n).toString(16).padStart(2, '0')

/**
 * Die Farbe des Logos: unter den deckenden Pixeln die häufigste kräftige
 * Farbe (Farbton in 12 Fächern), als Mittel ihres Fachs. Hat das Logo keine
 * kräftige Farbe (weisses oder schwarzes Logo), das Mittel aller deckenden
 * Pixel. Kein deckendes Pixel: `null`.
 */
export function logoFarbe(data: Uint8ClampedArray): string | null {
  const faecher = Array.from({ length: 12 }, () => ({ n: 0, r: 0, g: 0, b: 0 }))
  const alle = { n: 0, r: 0, g: 0, b: 0 }
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 160) continue
    const r = data[i], g = data[i + 1], b = data[i + 2]
    alle.n++; alle.r += r; alle.g += g; alle.b += b
    const max = Math.max(r, g, b), min = Math.min(r, g, b)
    if (max - min < 45) continue // grau, weiss, schwarz: kein Farbträger
    let ton: number
    if (max === r) ton = ((g - b) / (max - min) + 6) % 6
    else if (max === g) ton = (b - r) / (max - min) + 2
    else ton = (r - g) / (max - min) + 4
    const f = faecher[Math.floor(ton * 2) % 12]
    f.n++; f.r += r; f.g += g; f.b += b
  }
  const top = faecher.reduce((a, b) => (b.n > a.n ? b : a))
  // Ein Farbklecks unter 3 % der Fläche ist Akzent, nicht die Logofarbe.
  const wahl = top.n > 0 && top.n >= alle.n * 0.03 ? top : alle
  if (wahl.n === 0) return null
  return `#${hex(wahl.r / wahl.n)}${hex(wahl.g / wahl.n)}${hex(wahl.b / wahl.n)}`
}

/** Zipfelmütze, Höhe `s`, Spitze nach rechts hängend; (x, y) = links oben. */
export function zeichneMuetze(
  ctx: CanvasRenderingContext2D, x: number, y: number, s: number, farbe: string, rand = 0,
) {
  const k = s / 32
  ctx.save()
  if (rand > 0) {
    // Radier-Form: dieselbe Mütze, voll gefüllt und um `rand` Pixel dicker.
    ctx.lineJoin = 'round'
    ctx.lineWidth = (rand * 2) / k
  }
  ctx.translate(x, y)
  ctx.scale(k, k)
  ctx.fillStyle = farbe
  ctx.strokeStyle = farbe
  ctx.beginPath()
  ctx.moveTo(6, 23)
  ctx.bezierCurveTo(9, 11, 19, 3, 33, 7)
  ctx.bezierCurveTo(29, 11, 28, 16, 30, 23)
  ctx.closePath()
  ctx.fill()
  if (rand > 0) ctx.stroke()
  // Fellrand als Kontur — wirkt wie eine Linie des Logos, nicht wie ein Aufkleber.
  ctx.beginPath()
  ctx.roundRect(3.5, 21.5, 29, 7, 3.5)
  if (rand > 0) {
    ctx.fill()
    ctx.stroke()
  } else {
    ctx.lineWidth = 2.4
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.arc(34, 7, 3.8, 0, Math.PI * 2)
  ctx.fill()
  if (rand > 0) ctx.stroke()
  ctx.restore()
}

/** Vier Kerzen auf einer Linie, Gesamthöhe `h`, unten bündig mit `unten`. */
export function zeichneKerzen(
  ctx: CanvasRenderingContext2D, x: number, unten: number, h: number, farbe: string, brennend: number,
) {
  const breite = h * 0.13
  const abstand = h * 0.22
  const kerzeH = h * 0.5
  ctx.save()
  ctx.fillStyle = farbe
  ctx.strokeStyle = farbe
  ctx.lineCap = 'round'
  ctx.lineWidth = Math.max(1, h * 0.05)
  ctx.beginPath()
  ctx.moveTo(x, unten - ctx.lineWidth / 2)
  ctx.lineTo(x + abstand * 3 + breite, unten - ctx.lineWidth / 2)
  ctx.stroke()
  for (let i = 0; i < 4; i++) {
    const kx = x + i * abstand
    const oben = unten - ctx.lineWidth - kerzeH
    ctx.fillRect(kx, oben, breite, kerzeH)
    const mitte = kx + breite / 2
    ctx.lineWidth = Math.max(1, h * 0.025)
    ctx.beginPath()
    ctx.moveTo(mitte, oben)
    ctx.lineTo(mitte, oben - h * 0.06)
    ctx.stroke()
    ctx.lineWidth = Math.max(1, h * 0.05)
    if (i < brennend) {
      // Flamme als Tropfen, abgesetzt vom Docht.
      const fy = oben - h * 0.1
      const fh = h * 0.22
      ctx.beginPath()
      ctx.moveTo(mitte, fy - fh)
      ctx.bezierCurveTo(mitte + breite * 0.9, fy - fh * 0.4, mitte + breite * 0.7, fy, mitte, fy)
      ctx.bezierCurveTo(mitte - breite * 0.7, fy, mitte - breite * 0.9, fy - fh * 0.4, mitte, fy - fh)
      ctx.fill()
    }
  }
  ctx.restore()
}

export interface Deko { muetze: boolean; kerzen: number }

export interface DekoBild {
  src: string
  /** Bildhöhe ÷ Logohöhe: so viel höher wird das Bild, damit das Logo gleich gross bleibt. */
  skala: number
  /** Die Farbe des Logos — auch für den Schnee. */
  farbe: string
}

/** Logo + Deko auf ein Canvas; `null`, wenn es nicht geht (siehe Kopf). */
export function renderLogoMitDeko(img: HTMLImageElement, deko: Deko): DekoBild | null {
  try {
    const H = Math.min(img.naturalHeight, 240)
    const W = Math.round(img.naturalWidth * (H / img.naturalHeight))
    if (!W || !H) return null
    const mess = document.createElement('canvas')
    mess.width = W
    mess.height = H
    const mctx = mess.getContext('2d', { willReadFrequently: true })
    if (!mctx) return null
    mctx.drawImage(img, 0, 0, W, H)
    const data = mctx.getImageData(0, 0, W, H).data // wirft bei fehlender CORS-Freigabe
    const r = inhaltsRahmen(data, W, H)
    const farbe = logoFarbe(data)
    if (!r || !farbe) return null

    const muetzeH = r.h * 0.62
    const muetzeY = r.y - muetzeH * 0.52
    const oben = deko.muetze ? Math.max(0, -muetzeY) : 0
    const kerzenH = r.h * 0.95
    const links = deko.kerzen > 0 ? kerzenH * 0.22 * 3 + kerzenH * 0.13 + r.h * 0.25 : 0
    const links0 = deko.kerzen > 0 ? Math.max(0, links - r.x) : 0

    const c = document.createElement('canvas')
    c.width = Math.ceil(W + links0)
    c.height = Math.ceil(H + oben)
    const ctx = c.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(mess, links0, oben)
    if (deko.kerzen > 0) {
      zeichneKerzen(ctx, links0 + r.x - links, oben + r.y + r.h, kerzenH, farbe, deko.kerzen)
    }
    if (deko.muetze) {
      // Auf die linke obere Ecke des Inhalts, leicht nach links gekippt — bei
      // den meisten Logos sitzt dort das Zeichen.
      // Zuerst die Form der Mütze (etwas grösser) aus dem Logo radieren, dann
      // die Mütze hineinzeichnen: so sitzt sie IM Logo, mit sauberem Spalt,
      // statt über Strichen und Schrift zu liegen.
      const mx = links0 + r.x + Math.min(r.w, r.h) * 0.45 - muetzeH * 0.62
      const my = oben + muetzeY
      const gekippt = (zeichne: () => void) => {
        ctx.save()
        ctx.translate(mx + muetzeH * 0.6, my + muetzeH * 0.5)
        ctx.rotate(-0.26)
        ctx.translate(-(mx + muetzeH * 0.6), -(my + muetzeH * 0.5))
        zeichne()
        ctx.restore()
      }
      gekippt(() => {
        ctx.globalCompositeOperation = 'destination-out'
        zeichneMuetze(ctx, mx, my, muetzeH, farbe, muetzeH * 0.07)
      })
      gekippt(() => zeichneMuetze(ctx, mx, my, muetzeH, farbe))
    }
    return { src: c.toDataURL('image/png'), skala: c.height / H, farbe }
  } catch {
    return null
  }
}
