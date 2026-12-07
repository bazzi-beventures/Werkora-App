import { WikiSource } from '../api/wiki'

// Quellen einer Wiki-Antwort zusammenfassen (WikiBot.tsx).

/** Eine Quelle je Handbuch, stärkster Treffer zuerst — drei Zeilen zum selben
 *  PDF sind keine drei Quellen, sondern eine. */
export function dedupeSources(sources: WikiSource[]): WikiSource[] {
  const seen = new Set<string>()
  const out: WikiSource[] = []
  for (const s of sources) {
    const key = s.handbook_id || s.source_file || s.section
    if (!key || seen.has(key)) continue
    seen.add(key)
    out.push(s)
  }
  return out
}
