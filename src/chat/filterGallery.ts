import { GalleryMaterialOption } from '../api/chat'

// Reine, unit-testbare Filterfunktion: ein Artikel matcht, wenn JEDER Suchtoken in
// art_nr, name oder category vorkommt (case-insensitive, tokenisiert wie MaterialCombobox).
export function filterGallery(items: GalleryMaterialOption[], query: string): GalleryMaterialOption[] {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!tokens.length) return items
  return items.filter(m => {
    const hay = `${m.art_nr} ${m.name} ${m.category ?? ''}`.toLowerCase()
    return tokens.every(t => hay.includes(t))
  })
}
