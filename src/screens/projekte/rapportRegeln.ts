// Regeln der Rapport-Liste und des Rapport-Knopfs im Projekt-Detail der Monteur-App —
// rein, aus ProjekteScreen.tsx gezogen (tech-schulden-2026-12.md §6 Charge U Punkt 3).
// Der Server prüft dieselben Regeln nochmals; hier geht es darum, welcher Knopf
// überhaupt dasteht.
import type { ProjectReport } from '../../api/chat'
import { reportStatusLabel } from '../reportStatusLabel'

export interface RapportRechte {
  status: { text: string; tone: 'neutral' | 'warn' }
  canDelete: boolean
  canSign: boolean
  canDissolve: boolean
  canAddNext: boolean
}

/** Welche Knöpfe eine Rapportzeile trägt. */
export function rapportRechte(r: ProjectReport, teilrapportEnabled: boolean): RapportRechte {
  const billed = !!r.invoice_id
  const signed = !!r.signature_timestamp
  // Gebündelt heisst gesperrt — auch vor der Unterschrift (Spec §3.3).
  // Der Server lehnt es ohnehin ab; der Knopf soll gar nicht erst dastehen.
  const merged = !!r.merged_into_report_id
  const canDelete = r.is_own && !billed && !signed && !merged
  // Nachtragen ist grosszügiger als Löschen: eigener Rapport, noch
  // ohne Unterschrift — und die Rechnung darf den Kunden noch nicht
  // erreicht haben. Die blosse Verknüpfung sperrt nicht mehr, sonst
  // wäre ein still mitverrechneter Rapport nie mehr nachsignierbar.
  // Alt-Server ohne invoice_locked: dann zählt wieder die Verknüpfung.
  const invoiceLocked = r.invoice_locked ?? billed
  const status = reportStatusLabel(r, invoiceLocked)
  // Der Teilrapport wird nicht einzeln unterschrieben — dafür gibt es
  // den Gesamtrapport. Der Behälter dagegen schon: er IST der Zweck.
  //
  // Beim Gesamtrapport zählt `is_own` NICHT: er kann vom Kollegen oder
  // vom Projektleiter gebündelt worden sein (Spec §3.8/§6.3), und
  // unterschreiben lässt ihn, wer beim Kunden steht. Beim gewöhnlichen
  // Rapport bleibt es beim eigenen — dort ist die Unterschrift ein
  // Nachtrag zur eigenen Aufnahme.
  const canSign = !signed && !invoiceLocked && !r.is_partial
    && (r.is_aggregate ? (!r.dissolved_at && !r.pl_accepted_at) : r.is_own)
  // Auflösen: eigener, unsignierter, unverrechneter Behälter (Spec §3.6).
  // Den signierten löst nur der Projektleiter auf.
  const canDissolve = r.is_own && !!r.is_aggregate && !signed && !billed && !r.dissolved_at
  // «Weiterer Einsatz»: den bestehenden Rapport in die Serie aufnehmen
  // und gleich den nächsten Tag erfassen. Spiegelt `mark_partial_blocker`
  // — verrechnet, gebündelt oder selbst ein Behälter geht nicht. Nicht
  // auf `is_own` beschränkt: die mehrtägige Baustelle ist Teamarbeit,
  // dieselbe Regel wie beim Bündeln (Spec §3.8). Der Rapport darf schon
  // Teilrapport sein — dann entfällt nur die Umstellung.
  const canAddNext = teilrapportEnabled && !billed && !merged && !r.is_aggregate
  return { status, canDelete, canSign, canDissolve, canAddNext }
}

/**
 * Gibt es überhaupt etwas zu bündeln? Ein laufender Teilrapport wartet immer auf
 * seinen Gesamtrapport; bei gewöhnlichen Rapporten braucht es mindestens zwei,
 * sonst stünde der Knopf an jedem Projekt mit einem einzigen offenen Rapport.
 */
export function zeigeGesamtrapportKnopf(bundleable: Pick<ProjectReport, 'is_partial'>[]): boolean {
  return bundleable.some(r => r.is_partial) || bundleable.length >= 2
}

export type RapportSperrgrund = 'offerte' | 'stempel' | 'offline' | null

/**
 * Warum ist «Rapport erstellen» gesperrt? Zwei unabhängige Gründe, die
 * unterschiedliche Hinweise verdienen: 'offerte' hängt am Projekt (Feature
 * rapport_offerten_annahme_pflicht, vom Server als `rapport_blocked` geliefert),
 * 'stempel' am Benutzer (Feature rapport_nur_eingestempelt). Das Projekt gewinnt,
 * wenn beides zutrifft — es ist der speziellere Grund.
 *
 * Der Chat braucht das LLM. Ist kein Netz da und trägt der Mandant das
 * Offline-Formular nicht, ist der Knopf ehrlich gesperrt statt eine
 * Fehlermeldung nach dem Antippen zu liefern (Grundregel §4.1). Hier
 * genügt `online`: eine Sperre darf am Flag hängen, ein ANGEBOT nicht.
 */
export function rapportSperrgrund(a: {
  projektGesperrt: boolean; stempelBlocked: boolean; online: boolean; offlineWeg: boolean
}): RapportSperrgrund {
  return a.projektGesperrt ? 'offerte'
    : a.stempelBlocked ? 'stempel'
      : (!a.online && !a.offlineWeg) ? 'offline'
        : null
}
