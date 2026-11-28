// DOM-Teil des Vitest-Setups — lädt setup.ts nur in Dateien mit DOM-Umgebung (jsdom).
import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'
import { queryClient } from '../shared/queryClient'

// jsdom unter Node 25 liefert hier kein funktionsfähiges Storage-Objekt
// (localStorage ist ein leeres {} ohne getItem/clear). Der App-Code nutzt das
// globale `localStorage` direkt → wir installieren einen In-Memory-Storage-Polyfill,
// damit Source und Tests dieselbe, funktionierende Implementierung sehen.
class MemoryStorage implements Storage {
  private store = new Map<string, string>()
  get length() { return this.store.size }
  clear() { this.store.clear() }
  getItem(key: string) { return this.store.has(key) ? this.store.get(key)! : null }
  setItem(key: string, value: string) { this.store.set(key, String(value)) }
  removeItem(key: string) { this.store.delete(key) }
  key(index: number) { return Array.from(this.store.keys())[index] ?? null }
}

function installStorage(name: 'localStorage' | 'sessionStorage') {
  const storage = new MemoryStorage()
  for (const target of [globalThis, window] as object[]) {
    Object.defineProperty(target, name, { value: storage, writable: true, configurable: true })
  }
}

installStorage('localStorage')
installStorage('sessionStorage')

// jsdom bringt kein IndexedDB mit. Der Offline-Foto-Puffer (api/photoQueue.ts)
// liegt dort, weil ein Handyfoto für localStorage zu gross ist — ohne Polyfill
// liefe jeder Test daran vorbei (die Modulfunktionen fangen ein fehlendes
// IndexedDB ab und tun brav nichts, was den Test grün ausgehen liesse, ohne
// dass je etwas gepuffert wurde). `fake-indexeddb` ist die Referenz-
// Implementierung der Spezifikation und bleibt reines Test-Werkzeug.
if (typeof globalThis.indexedDB === 'undefined') {
  const { indexedDB, IDBKeyRange } = await import('fake-indexeddb')
  for (const target of [globalThis, window] as object[]) {
    Object.defineProperty(target, 'indexedDB', { value: indexedDB, writable: true, configurable: true })
    Object.defineProperty(target, 'IDBKeyRange', { value: IDBKeyRange, writable: true, configurable: true })
  }
}

// window.matchMedia fest auf `matches: false` = Desktop-Breakpoint. useIsMobile()
// ruft es beim ersten Render auf; wer Mobile testen will, überschreibt
// window.matchMedia im jeweiligen Test. Bewusst auch dort gesetzt, wo die
// Umgebung ein eigenes matchMedia mitbringt (happy-dom wertet Queries gegen
// seine Fenstergrösse aus): jeder Test soll denselben, festen Ausgangspunkt sehen.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  configurable: true,
  value: (query: string): MediaQueryList => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }),
})

// jsdom kennt kein Layout und implementiert scrollIntoView nicht. Mehrere
// Formulare scrollen sich beim Mounten selbst in den Sichtbereich — ohne Stub
// wirft dieser Effekt und reisst den Test mit.
if (typeof Element.prototype.scrollIntoView !== 'function') {
  Element.prototype.scrollIntoView = () => {}
}

// happy-dom hat kein confirm/alert/prompt (jsdom hat «not implemented»-Attrappen).
// Tests mit Rückfrage spionieren darauf (`vi.spyOn(window, 'confirm')`) — dafür
// muss es eine Funktion geben. Ohne Antwort gilt die Rückfrage als abgelehnt.
for (const [name, antwort] of [['confirm', false], ['alert', undefined], ['prompt', null]] as const) {
  if (typeof window[name] !== 'function') {
    Object.defineProperty(window, name, { value: () => antwort, writable: true, configurable: true })
  }
}

// React-Komponenten nach jedem Test aus dem jsdom-Dokument entfernen — und den
// sessionStorage leeren: er lebt hier pro Testdatei, nicht pro Test. Seit die
// Einsatzplanung ihre Ansicht in der Sitzung merkt (scheduleViewState.ts),
// begann sonst jeder Test in der Ansicht, in der der vorige aufgehört hatte.
// localStorage bleibt bewusst stehen — dort räumen die Tests selbst, wo nötig.
afterEach(() => {
  cleanup()
  window.sessionStorage.clear()
})

// TanStack Query (src/shared/queryClient.ts) hält einen Cache je Prozess — ohne Leeren
// sähe der nächste Testfall die Antworten des vorigen.
afterEach(() => { queryClient.clear() })
