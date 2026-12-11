import type { ProjectFileCategory } from './types'

// Abschnitte der Dokument-Ablagen je Bereich (FileSection.tsx).

export const PROJECT_DOC_SECTIONS: { key: ProjectFileCategory; title: string; legacyFallback?: boolean }[] = [
  { key: 'fotos', title: 'Fotos' },
  { key: 'masse', title: 'Masse' },
  { key: 'sonstiges', title: 'Sonstiges', legacyFallback: true },
  // Dokumente für den Kunden (z.B. Produktprospekt) — können beim Versand einer
  // Offerte als E-Mail-Anhang gewählt werden (Feature prospekt_mit_offerte).
  { key: 'anhang', title: 'Anhänge für Offerte' },
]

/** Ein Abschnitt der Dateiliste. `readOnly`: kein Hochladen, Umbenennen oder
 *  Löschen — die Dateien entstehen anderswo; ohne Dateien fällt er ganz weg. */
export interface DocSection {
  key: ProjectFileCategory
  title: string
  legacyFallback?: boolean
  readOnly?: boolean
}

export const SUPPLIER_DOC_SECTIONS: DocSection[] = [
  // Chronologie des Beschaffungsablaufs: erst das Angebot des Lieferanten, dann
  // Bestellung, AB, Lieferschein, Rechnung.
  { key: 'angebot_lieferant', title: 'Angebote Lieferant' },
  { key: 'bestellungen', title: 'Bestellungen' },
  { key: 'auftragsbestaetigung', title: 'Auftragsbestätigung' },
  { key: 'lieferschein', title: 'Lieferschein' },
  // Die visierte Lieferantenrechnung (Modul `kreditoren`). Sie legt das Visum hier
  // ab; hochladen geht nicht (der Server lehnt die Kategorie ab), löschen und
  // umbenennen auch nicht — die Rechnung führt «Lieferantenrechnungen», das hier
  // ist ihr Abzug am Projekt. Ohne Dateien (Betrieb ohne Modul) kein Abschnitt.
  { key: 'rechnung_lieferant', title: 'Rechnungen Lieferant', readOnly: true },
]

// Ordner der Projektleitung (WW-140): was im Büro bleibt, ohne Lieferantendokument zu
// sein — Bestätigungen von Kunden und Architekten, Verträge, Korrespondenz. Steht im
// Reiter «Dokumente» unter einer eigenen Überschrift, weil die Monteure alles darüber
// sehen und dieses eine nicht (ADMIN_ONLY_FILE_CATEGORIES in agents/routers/_deps.py).
export const CONFIDENTIAL_DOC_SECTIONS: DocSection[] = [
  { key: 'vertraulich', title: 'Vertrauliche Dokumente' },
]

// Hochgeladene Rapporte, die nicht im System erfasst wurden: das ausgefüllte
// Papier-Blatt und Rapporte aus Fremdsystemen (z.B. Sorba). Steht im Rapporte-Tab
// unter der Rapport-Liste, nicht im Dokumente-Tab.
export const REPORT_DOC_SECTIONS: { key: ProjectFileCategory; title: string }[] = [
  { key: 'rapport', title: 'Hochgeladene Rapporte (Papier / Fremdsystem)' },
]

// Offerten, die nicht in diesem System entstanden sind: die eingescannte Papier-
// Offerte, eine Offerte aus einem Vorgängersystem oder die eines Drittanbieters.
// Steht im Offerten-Tab unter der Offerten-Liste — analog zu den hochgeladenen
// Rapporten. NICHT zu verwechseln mit 'anhang' ("Anhänge für Offerte"): das sind
// Dokumente, die MIT der Offerte an den Kunden rausgehen. Hier liegt das Dokument
// nur am Projekt.
// Fotos und Unterlagen zu Garantiefällen: die Mängelrüge des Kunden, die Fotos
// von der Besichtigung. Stehen im Reiter «Garantie» — dort, wo der Fall geführt
// wird (docs/specs/garantiefall.md §4). Ohne den Eintrag in ALL_CATEGORY_KEYS
// oben erschienen sie zusätzlich unter «Sonstiges».
export const WARRANTY_DOC_SECTIONS: { key: ProjectFileCategory; title: string }[] = [
  { key: 'garantie', title: 'Fotos und Unterlagen zu Garantiefällen' },
]

export const QUOTE_DOC_SECTIONS: { key: ProjectFileCategory; title: string }[] = [
  { key: 'offerte', title: 'Hochgeladene Offerten (Papier / Fremdsystem)' },
  // Die versendeten Auftragsbestätigungen: das PDF legt der Versand-Knopf selbst hier
  // ab (Backend: services/quote_order_confirmation_pdf.py). Bewusst kein eigener Reiter
  // — die Auftragsbestätigung IST die angenommene Offerte, nur weitergeführt. Hochladen
  // bleibt möglich (nachgereichte/unterschriebene Fassung).
  { key: 'auftragsbestaetigung_kunde', title: 'Auftragsbestätigungen an den Kunden' },
]
