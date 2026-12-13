import { describe, it, expect, afterEach } from 'vitest'
import { pdfUploadErrorMessage, skontoValidationError } from './quoteFormPruefung'
import { ApiError } from '../../api/client'

// Kern der Änderung: ein angehaktes, aber leeres Skonto-Feld wurde früher still zu
// "kein Skonto" — die Offerte ging ohne Hinweis zum Kunden. Die Grenzen spiegeln
// services/quote_service.py::normalize_skonto.
describe('skontoValidationError', () => {
  it('prüft nichts, solange das Häkchen aus ist', () => {
    expect(skontoValidationError(false, '', '')).toBeNull()
    expect(skontoValidationError(false, 'quatsch', '-5')).toBeNull()
  })

  it('verlangt den Prozentsatz, wenn das Häkchen gesetzt ist', () => {
    expect(skontoValidationError(true, '', '10')).toMatch(/Prozentsatz/i)
    expect(skontoValidationError(true, '   ', '10')).toMatch(/Prozentsatz/i)
  })

  it('verlangt die Zahlungsfrist, wenn das Häkchen gesetzt ist', () => {
    expect(skontoValidationError(true, '2', '')).toMatch(/Zahlungsfrist/i)
  })

  it('weist Prozentsätze ausserhalb von 0 bis 100 ab', () => {
    expect(skontoValidationError(true, '0', '10')).toMatch(/über 0/i)
    expect(skontoValidationError(true, '-1', '10')).toMatch(/über 0/i)
    expect(skontoValidationError(true, '101', '10')).toMatch(/100/)
    expect(skontoValidationError(true, 'zwei', '10')).toMatch(/Zahl/i)
  })

  it('weist negative Fristen ab, lässt 0 Tage aber zu', () => {
    expect(skontoValidationError(true, '2', '-1')).toMatch(/Zahlungsfrist/i)
    expect(skontoValidationError(true, '2', '0')).toBeNull()
  })

  it('akzeptiert gültige Eingaben inkl. Komma-Dezimaltrennung', () => {
    expect(skontoValidationError(true, '2', '10')).toBeNull()
    expect(skontoValidationError(true, '2,5', '10')).toBeNull()
    expect(skontoValidationError(true, '100', '30')).toBeNull()
  })
})

// Kundenmeldung: "PDF lädt, dann passiert nichts, ich muss nochmal hochladen."
// Eine der Ursachen war eine leere Fehlermeldung — die Formulare rendern mit
// `{pdfError && …}`, ein Leerstring zeigt dort nichts an.
describe('pdfUploadErrorMessage', () => {
  const setOnline = (v: boolean) =>
    Object.defineProperty(navigator, 'onLine', { value: v, configurable: true })
  afterEach(() => setOnline(true))

  it('gibt bei abgebrochener Verbindung NICHT "kein Internet" aus, wenn der Browser online ist', () => {
    // ApiError(0) heisst nur "fetch abgebrochen". Auf dem OCR-Endpoint ist das
    // fast immer der Proxy, der waehrend der laufenden Analyse dichtmacht.
    setOnline(true)
    const msg = pdfUploadErrorMessage(new ApiError(0, 'Keine Internetverbindung'))
    expect(msg).toMatch(/Verbindung zum Server ist abgebrochen/i)
    expect(msg).not.toMatch(/Keine Internetverbindung/i)
  })

  it('meldet echtes Offline nur, wenn der Browser sich selbst offline meldet', () => {
    setOnline(false)
    expect(pdfUploadErrorMessage(new ApiError(0, 'egal'))).toMatch(/Keine Internetverbindung/i)
  })

  it('reicht die Serverantwort durch (z.B. das 422-Detail des OCR-Endpoints)', () => {
    const msg = pdfUploadErrorMessage(new ApiError(422, 'PDF-Extraktion fehlgeschlagen: ungültiges JSON'))
    expect(msg).toBe('PDF-Extraktion fehlgeschlagen: ungültiges JSON')
  })

  it('liefert nie einen Leerstring — auch nicht bei leerer oder fremder Fehlerform', () => {
    expect(pdfUploadErrorMessage(new ApiError(500, ''))).not.toBe('')
    expect(pdfUploadErrorMessage(new Error('   '))).not.toBe('')
    expect(pdfUploadErrorMessage(undefined)).not.toBe('')
    expect(pdfUploadErrorMessage({ irgendwas: true })).not.toBe('')
  })
})
