// Unterschriftsfeld für Belege, die keine Rapporte sind (Übergabeprotokoll der Indirect
// Materials, docs/specs/indirect-materials.md §7). Gibt bei jedem Strich die Unterschrift
// als PNG-Data-URI nach oben, `null` solange leer. Pointer-Events: Finger, Stift und Maus
// über einen Weg. Das Rapport-Pad (`chat/SignaturePad.tsx`) speichert selbst und trägt
// «Unterschrift Kunde» — darum ein eigenes, schlankes Feld.
import { useEffect, useRef } from 'react'
import './unterschriftFeld.css'

/** Fläche in Gerätepixeln grundieren, auch nach «Löschen». Hintergrund und Strich kommen
 *  aus `unterschriftFeld.css` (bewusst hell in jedem Theme: das Bild landet im PDF). */
function grundieren(canvas: HTMLCanvasElement | null) {
  const c = canvas?.getContext('2d')
  if (!canvas || !c) return
  const stil = getComputedStyle(canvas)
  const dpr = window.devicePixelRatio || 1
  const rect = canvas.getBoundingClientRect()
  canvas.width = Math.max(1, rect.width * dpr)
  canvas.height = Math.max(1, rect.height * dpr)
  c.setTransform(dpr, 0, 0, dpr, 0, 0)
  c.fillStyle = stil.backgroundColor || 'white'
  c.fillRect(0, 0, rect.width, rect.height)
  c.strokeStyle = stil.color || 'black'
  c.lineWidth = 2.5
  c.lineCap = 'round'
  c.lineJoin = 'round'
}

export function UnterschriftFeld({ onChange, label = 'Unterschrift' }: {
  onChange: (dataUrl: string | null) => void
  label?: string
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const zeichnet = useRef(false)
  const leer = useRef(true)

  function ctx(): CanvasRenderingContext2D | null {
    return canvasRef.current?.getContext('2d') ?? null
  }

  useEffect(() => {
    const f = requestAnimationFrame(() => grundieren(canvasRef.current))
    return () => cancelAnimationFrame(f)
  }, [])

  function punkt(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  function start(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = ctx()
    if (!c) return
    e.preventDefault()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    const { x, y } = punkt(e)
    c.beginPath()
    c.moveTo(x, y)
    zeichnet.current = true
  }

  function weiter(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = ctx()
    if (!zeichnet.current || !c) return
    e.preventDefault()
    const { x, y } = punkt(e)
    c.lineTo(x, y)
    c.stroke()
    leer.current = false
  }

  function ende() {
    if (!zeichnet.current) return
    zeichnet.current = false
    if (!leer.current) onChange(canvasRef.current?.toDataURL('image/png') ?? null)
  }

  function loeschen() {
    grundieren(canvasRef.current)
    leer.current = true
    onChange(null)
  }

  return (
    <div className="unterschrift-feld">
      <div className="unterschrift-feld-kopf">
        <span>{label}</span>
        <button type="button" className="unterschrift-feld-loeschen" onClick={loeschen}>Löschen</button>
      </div>
      <canvas ref={canvasRef} className="unterschrift-feld-flaeche" aria-label={label}
        onPointerDown={start} onPointerMove={weiter} onPointerUp={ende} onPointerLeave={ende} onPointerCancel={ende} />
    </div>
  )
}
