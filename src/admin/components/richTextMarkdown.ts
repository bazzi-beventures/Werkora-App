import MarkdownIt from 'markdown-it'
import TurndownService from 'turndown'

// Markdown <-> HTML des Freitext-Editors (RichTextField.tsx).

// Deckungsgleich mit services/invoice_generator._MD_RENDERER: nur fett/kursiv/Listen/
// Umbrüche, html=false (kein rohes HTML), keine Link-/Bild-Regeln.
const md = MarkdownIt('zero', { html: false, breaks: true }).enable([
  'emphasis', 'list', 'newline', 'escape',
])

// Spacer für bewusst gesetzte Leerzeilen. NBSP (U+00A0) ist keine Markdown-Blankline,
// daher behalten JS- und Python-markdown-it den Absatz (statt ihn zu kollabieren).
const NBSP = String.fromCharCode(160)

// HTML -> Markdown-Subset. Semantische Tags (<b>/<strong>, <i>/<em>, <ul>/<ol>) erwartet;
// styleWithCSS wird unten abgeschaltet, damit execCommand keine <span style>-Bold erzeugt
// (die turndown nicht in `**` überführen könnte).
const turndown = new TurndownService({
  emDelimiter: '*',
  strongDelimiter: '**',
  bulletListMarker: '-',
  headingStyle: 'atx',
  // Leere Blöcke (leere Absätze — auch beim Neu-Laden erzeugte <p>NBSP</p>) als
  // NBSP-Spacer serialisieren statt verwerfen, sonst driften bewusst gesetzte Leerzeilen
  // beim ersten Edit nach dem Laden wieder weg (Roundtrip-Instabilität).
  // node.isBlock ist ein Laufzeit-Feld von turndown, in @types/turndown (HTMLElement) nicht typisiert.
  blankReplacement: (_content, node) => ((node as unknown as { isBlock: boolean }).isBlock ? '\n\n' + NBSP + '\n\n' : ''),
})

// Ein Stern zwischen zwei Ziffern ist ein Mass («2400*1800»), kein Kursiv-Marker —
// sonst würde in einem alten Klartext mit zwei Massen alles dazwischen kursiv.
// Spiegel von services/invoice_generator._DIMENSION_STAR_RE, damit Editor und PDF
// dasselbe zeigen. Was der Editor selbst schreibt, escaped turndown ohnehin (`\*`).
export function protectDimensions(value: string): string {
  return value.replace(/(\d)\*(?=\d)/g, '$1\\*')
}

export function mdToHtml(value: string): string {
  if (!value || value.trim() === '') return ''
  return md.render(protectDimensions(value))
}

export function htmlToMd(html: string): string {
  // turndown polstert Listen-Marker ("-   a", "1.  a") zur Ausrichtung — auf ein
  // Leerzeichen normalisieren, damit der gespeicherte Markdown-Text sauber bleibt und
  // stabil round-trippt (rendert ohnehin identisch). Nur flache Listen (kein Nesting-UI).
  return turndown
    .turndown(html || '')
    .replace(/^(\s*)([-*+])\s+/gm, '$1$2 ')
    .replace(/^(\s*)(\d+\.)\s+/gm, '$1$2 ')
    // Frisch getippte Leerzeilen (<div><br></div>) rendert turndown als reine
    // Leerzeichen-Zeile — markdown-it würde die kollabieren. → NBSP-Spacer, damit die
    // Leerzeile in Editor UND PDF erhalten bleibt. (Rand-Leerzeilen entfernt .trim().)
    .replace(/^[ \t]+$/gm, NBSP)
    .trim()
}
