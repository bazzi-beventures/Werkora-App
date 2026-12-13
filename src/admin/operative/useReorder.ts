import { useState } from 'react'
import type { Dispatch, DragEvent, SetStateAction } from 'react'

// ── Positionen verschieben ─────────────────────────────────────────
// Reine Array-Verschiebung, ausserhalb der Komponente gehalten, damit sie
// unabhängig unit-testbar ist (siehe QuoteRowControls.test.tsx).
export function moveItem<T>(arr: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= arr.length || to >= arr.length) return arr
  const next = arr.slice()
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

// Verschiebe-Verhalten für eine Positionsliste: nativer HTML5-Drag am Griff
// (Desktop) plus ▲/▼-Buttons (Touch/Tastatur). Pro Liste einmal aufrufen —
// jeder Aufruf hält seinen eigenen Drag-Zustand, damit sich mehrere Listen im
// selben Formular nicht gegenseitig stören.
export function useReorder<T>(setRows: Dispatch<SetStateAction<T[]>>) {
  return useVerschieben((from, to) => setRows(rows => moveItem(rows, from, to)))
}

// Dasselbe Verhalten mit eigener Verschiebe-Regel: für Listen, die nicht ein Array
// sind — der Waren-Block der Maske «Offerte neu» zeigt Katalog-Material und freie
// Positionen als eine Liste (quotes/warenReihenfolge.ts).
export function useVerschieben(moveRow: (from: number, to: number) => void) {
  const [fromIndex, setFromIndex] = useState<number | null>(null)
  const [overIndex, setOverIndex] = useState<number | null>(null)

  // Nur der Griff ist draggable — so bleibt Textauswahl in den Feldern möglich.
  function handleProps(i: number) {
    return {
      draggable: true,
      onDragStart: (e: DragEvent) => {
        setFromIndex(i)
        e.dataTransfer.effectAllowed = 'move'
        // Firefox startet den Drag nur, wenn Daten gesetzt sind.
        e.dataTransfer.setData('text/plain', String(i))
      },
      onDragEnd: () => { setFromIndex(null); setOverIndex(null) },
    }
  }

  // Die Zeile selbst ist Drop-Ziel; data-drop-target steuert nur die Hervorhebung.
  function rowProps(i: number) {
    return {
      onDragOver: (e: DragEvent) => {
        if (fromIndex === null) return
        e.preventDefault()
        if (overIndex !== i) setOverIndex(i)
      },
      onDrop: (e: DragEvent) => {
        e.preventDefault()
        if (fromIndex !== null) moveRow(fromIndex, i)
        setFromIndex(null)
        setOverIndex(null)
      },
      'data-drop-target': fromIndex !== null && overIndex === i && fromIndex !== i ? 'true' : undefined,
    }
  }

  return { moveRow, handleProps, rowProps }
}

/** Was `useReorder` liefert — als eigener Typ, damit Karten es als Prop
 *  durchreichen können (quotes/neu/WarenTeile). */
export type Reorder = ReturnType<typeof useReorder<never>>
