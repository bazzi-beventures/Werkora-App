// Die Festtags-Szenen am Mandantenlogo (Spec docs/specs/eastereggs.md §8.1):
// am 24. und 25. Dezember der Rentierschlitten, an Silvester und Neujahr das
// Feuerwerk. Je einmal am Tag je Konto von selbst kurz nach dem Öffnen, sonst
// per Klick aufs Logo; um Mitternacht an Silvester, wenn die App offen ist,
// das grosse Neujahrsfeuerwerk mit Gruss.
//
// Eigenes Canvas neben dem des Schnees: beide Schleifen leeren ihr Canvas
// jeden Frame, auf einem gemeinsamen würden sie sich gegenseitig löschen.

import { useCallback, useEffect, useRef, type RefObject } from 'react'
import { festtag, msBisNeujahr, tagesSchluessel } from './advent'
import { neujahrsFeuerwerk, zuendeFeuerwerk } from './feuerwerk'
import { lassSchlittenFliegen, type Lauf } from './schlitten'
import { hinweisGezeigt, merkeHinweis } from './seen'

/** So lange nach dem Öffnen startet die Szene von selbst — das Logo ist dann gezeichnet. */
const AUTO_MS = 1_500

export type SzenenArt = 'schlitten' | 'feuerwerk' | null

/** Welche Szene heute läuft, nach Festtag und den beiden Schaltern. */
export function szeneHeute(heute: Date, schlitten: boolean, feuerwerk: boolean): SzenenArt {
  const f = festtag(heute)
  if (f === 'weihnachten' && schlitten) return 'schlitten'
  if (f === 'silvester' && feuerwerk) return 'feuerwerk'
  return null
}

interface Args {
  art: SzenenArt
  heute: Date
  userId: string
  canvasRef: RefObject<HTMLCanvasElement | null>
  farbeRef: RefObject<string | null>
}

/** Startet die Szene des Tages; `starte` ist für den Klick aufs Logo. */
export function useFesttagsSzene({ art, heute, userId, canvasRef, farbeRef }: Args): () => void {
  const laufRef = useRef<Lauf | null>(null)
  const tag = tagesSchluessel(heute)
  const neujahr = heute.getMonth() === 0
  const jahr = heute.getFullYear()

  const starte = useCallback(() => {
    const canvas = canvasRef.current
    if (!art || !canvas) return
    laufRef.current?.stop()
    const fertig = () => { laufRef.current = null }
    const farbe = farbeRef.current
    laufRef.current = art === 'schlitten'
      ? lassSchlittenFliegen(canvas, farbe, fertig)
      : neujahr
        ? neujahrsFeuerwerk(canvas, farbe, jahr, fertig)
        : zuendeFeuerwerk(canvas, farbe, fertig)
  }, [art, canvasRef, farbeRef, neujahr, jahr])

  // Einmal am Tag je Konto von selbst.
  useEffect(() => {
    if (!art || hinweisGezeigt(userId, tag, art)) return
    const t = window.setTimeout(() => {
      merkeHinweis(userId, tag, art)
      starte()
    }, AUTO_MS)
    return () => window.clearTimeout(t)
  }, [art, userId, tag, starte])

  // Mitternacht an Silvester: das grosse Feuerwerk mit dem neuen Jahr.
  useEffect(() => {
    if (art !== 'feuerwerk') return
    const ms = msBisNeujahr(new Date())
    if (ms === null) return
    const t = window.setTimeout(() => {
      const canvas = canvasRef.current
      if (!canvas) return
      laufRef.current?.stop()
      laufRef.current = neujahrsFeuerwerk(canvas, farbeRef.current, jahr + 1, () => { laufRef.current = null })
    }, ms)
    return () => window.clearTimeout(t)
  }, [art, canvasRef, farbeRef, jahr])

  useEffect(() => () => laufRef.current?.stop(), [])

  return starte
}
