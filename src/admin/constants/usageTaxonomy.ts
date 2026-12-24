// Zuordnung der audit_log-Aktionen zu Modulen und lesbaren Namen.
// Spec: docs/specs/nutzungs-dashboard.md §6.4.
//
// Warum hier und nicht in der View: jede neue Aktion wäre sonst eine Migration.
// Warum Regeln statt 111 Einzelzeilen für das Modul: Aktionen folgen dem Schema
// `admin_<verb>_<objekt>`, neue fallen damit automatisch richtig. Was durchfällt,
// landet sichtbar im Bucket „nicht zugeordnet" — die Aufforderung, eine Regel zu
// ergänzen, statt stillem Datenverlust.
//
// KNOWN_ACTIONS unten wird von tests/unit/test_usage_taxonomy.py gegen die
// tatsächlichen `_pwa_audit(...)`-Aufrufe in agents/ geprüft: eine neue Aktion
// ohne Eintrag macht die CI rot.

/** Modul-Schlüssel aus config.KNOWN_MODULES oder ein Sammeltopf-Pseudomodul. */
export type UsageModule = string

/**
 * Pseudomodule für das, was jeder Mandant hat und was deshalb in keinem
 * KNOWN_MODULES-Eintrag steht. Ohne sie landete die Hälfte der Aktionen unter
 * „nicht zugeordnet" und die Modul-Tabelle wäre unlesbar.
 */
export const PSEUDO_MODULES: Record<string, string> = {
  grundfunktion: 'Grundfunktionen',
  rapport: 'Rapporte',
  konfiguration: 'Konfiguration',
  // INSERT/UPDATE/DELETE/ANONYMIZE aus db/: der DSGVO-Audit-Trail auf
  // Arbeitszeiten, Rapporten und Materialverbrauch (20260320_add_audit_log.sql).
  // Gehört zu keinem Modul — es ist die Korrektur der Daten selbst.
  datenkorrektur: 'Datenkorrekturen',
}

export const UNMAPPED = 'nicht_zugeordnet'

// Reihenfolge = Priorität; die erste passende Regel gewinnt.
const RULES: { test: RegExp; module: UsageModule }[] = [
  // Der rohe DSGVO-Audit-Trail aus db/ (Grossbuchstaben, kein Präfix).
  { test: /^(INSERT|UPDATE|DELETE|ANONYMIZE)$/,  module: 'datenkorrektur' },
  // Betriebsmaterial (docs/specs/indirect-materials.md): Werkzeug, Geräte, Fahrzeuge.
  // Hängt am Modul «Lager» (Beta-Flag `indirect_materials`, Entscheid 09.12.2026).
  { test: /^indirect_material_/,                 module: 'inventory' },
  // Rapport-Aktionen der Monteur-Seite. Muss VOR der Material-Regel stehen —
  // sonst schnappt sich /material/ das `report_kleinmaterial_recorded` und der
  // Rapport landet unter Lager.
  // `aggregate_report` fuer den Sammelrapport (Teilrapporte buendeln/aufloesen) —
  // die Aktionen heissen `create_/dissolve_aggregate_report` und traegen weder das
  // Praefix `report_` noch das Wort "rapport".
  { test: /^(report_|log_report)|rapport|aggregate_report/, module: 'rapport' },
  // Mandanten-Einstellungen und Superadmin-Werkzeuge. Vor /schedul/, sonst
  // zählt `admin_update_tenant_scheduling` als Einsatzplanung.
  // `rueckmeldung_` (mit Unterstrich) sind die Superadmin-Aktionen der
  // Kunden-Rückmeldung; die Kundenantwort selbst (`public_rueckmeldung`) fällt
  // hier durch und landet unten bei den Projekten.
  // bexio-Anbindung: vor der Rechnungs-Regel, sonst landete bexio_invoice_* unter «Rechnungen».
  { test: /^bexio_/,                             module: 'bexio' },
  // «Mit Microsoft verbinden» (docs/specs/microsoft-365-verbindung.md) ist Einrichtung.
  { test: /^ms_/,                                module: 'konfiguration' },
  { test: /tenant_|superadmin_push|support_ticket|feature_request|newsletter|rueckmeldung_/, module: 'konfiguration' },
  { test: /aftersales/,                          module: 'aftersales' },
  // Offerten-Umfeld: 'variant' (Offerten-Variante), 'special_position' und
  // 'installation_template' tragen das Wort "quote" nicht im Namen.
  { test: /quote|variant|special_position|installation_template/, module: 'quotes' },
  { test: /camt|reconcile/,                      module: 'payment_matching' },
  { test: /invoice|anzahlung|mahnung|mahnstopp|zahlungserinnerung/,  module: 'invoicing' },
  // Filialen bestimmen die Feiertage für Soll und Ferienkonto (ferienplanung.md §10.3)
  { test: /absence|vacation|filiale|_ferien_/,  module: 'hr' },
  { test: /correction|clock_in|clock_out|timesheet|zeit_/, module: 'timekeeping' },
  // Aufgaben-Vorlagen vor /project/, sonst zählen sie als Grundfunktion.
  { test: /task_template|board_task/,            module: 'task_board' },
  // Garantiefälle vor /project/: `admin_create_warranty_case` hängt am Projekt,
  // gehört aber zum Modul `warranty` (docs/specs/garantiefall.md Phase 2).
  { test: /warranty/,                            module: 'warranty' },
  // Erinnerungen (docs/specs/erinnerungen.md). Exakt statt /reminder/: die
  // Offerten-Erinnerung `admin_send_quote_reminder` gehört zu den Offerten.
  { test: /^admin_(create|update|delete)_reminder$/, module: 'reminders' },
  // Lieferschein (docs/specs/lieferschein-erfassung.md) — vor /project/:
  // die Zuordnung hängt am Projekt, gehört aber zum Modul.
  // «Fehlt etwas?» (docs/specs/fehlt-meldung.md).
  { test: /^fehlt_meldung_/,                     module: 'fehlt_meldung' },
  { test: /delivery_note/,                       module: 'lieferschein_erfassung' },
  // Lieferantenrechnungen (docs/specs/lieferantenrechnung-bexio.md) — vor
  // /project/ und vor /supplier/ (Lager): die Kontierung hängt am Projekt, ein
  // aus der Rechnung angelegter Lieferant bleibt aber `admin_create_supplier`.
  // `kontierungs_regel_*`: Regeln des Buchhaltungsassistenten (Modul setzt `kreditoren` voraus).
  { test: /kreditor|supplier_bill|kontierungs_regel/, module: 'kreditoren' },
  // Mail-Eingang (docs/specs/mail-eingang-triage.md) — vor /project/ und
  // /customer/: übernommene Vorschläge schreiben Entwurf, Projekt- oder
  // Kundennotiz, gehören aber zum Modul. Auch `mail_eingang_config_set` (der
  // Betreiber setzt Postfach und Absenderschranke) zählt hierher.
  { test: /^mail_eingang_|^eingang_zustaendigkeiten_/, module: 'mail_eingang' },
  // Datenpflege im Büro-Assistenten (docs/specs/assistent-datenpflege.md):
  // zusammenführen, aufräumen und Rückgängig gehören zum Modul, nicht zum Kundenstamm.
  { test: /^datenpflege_/,                       module: 'buero_assistent' },
  // Servicebegleitung (docs/specs/servicebegleitung.md): die Unterwegs-Meldung an
  // den Kunden und die Einstellung des Betreibers.
  { test: /^einsatz_meldung|^service_begleitung_|^terminanfrage_|^kundenlink_|^termindauer_/, module: 'service_begleitung' },
  // Datenübergabe an Werkora (docs/specs/datenuebergabe.md).
  { test: /^datenuebergabe_/,                    module: 'datenuebergabe' },
  // Hagelschaden (docs/specs/hagelschaden-dashboard.md) — vor /project/.
  { test: /hagelschaden/,                        module: 'hagelschaden' },
  // Terminbestätigung (docs/specs/termin-bestaetigung-kunde.md) — vor /appointment/:
  // der Versand hängt am Termin, gehört aber zum eigenen Modul.
  { test: /appointment_notice/,                  module: 'termin_bestaetigung' },
  // /schedul/ vor /project/: `admin_update_project_schedule` ist Einsatzplanung.
  { test: /schedul|appointment|^termin_farben_/, module: 'scheduling' },
  { test: /document_backup/,                     module: 'document_backup' },
  // Skill-Matrix (Personal, Spec mitarbeiterdisposition-faehigkeiten-routen.md §4.5).
  { test: /skill/,                               module: 'grundfunktion' },
  // `reorder` ausdrücklich: die Bestellvorschläge heissen
  // `admin_reorder_draft_send`/`_discard` und tragen weder "material" noch
  // "stock" im Namen, gehören aber zum Lager (Lager v2, 20260919).
  { test: /material|stock|reorder|unit|pricing_rule|supplier|frequent/, module: 'inventory' },
  // `beta_tester` steht ausdrücklich da: die Aktion heisst `admin_set_beta_tester`
  // und trägt weder "user" noch "staff" im Namen, gehört aber zur Benutzerverwaltung
  // wie `admin_update_user` (docs/specs/beta-tester.md §5.7).
  // `public_rueckmeldung`: die Antwort eines Kunden auf die Umfrage
  // (docs/specs/kunden-rueckmeldung-kampagne.md) — sie schreibt Bemerkung und
  // Fotos ins Projekt, trägt das Wort aber nicht im Namen.
  // `^mfa_`: Passkeys und Wiederherstellungscodes des Betreiber-Kontos
  // (docs/specs/betreiber-mfa.md) — Kontoverwaltung wie `admin_generate_pin`.
  { test: /project|customer|staff|user|pin|beta_tester|public_rueckmeldung|^mfa_/, module: 'grundfunktion' },
]

/**
 * Module, für die es überhaupt eine Regel gibt. Nur sie können je eine Zahl
 * > 0 tragen — für alle anderen ist "0 Aktionen" keine Messung, sondern das
 * Fehlen einer Messung.
 *
 * Aus RULES abgeleitet statt von Hand gepflegt: eine neue Regel macht ihr Modul
 * automatisch messbar. Eine zweite Liste hier würde beim ersten Nachtrag
 * auseinanderlaufen, und zwar still.
 */
const RULE_MODULES: ReadonlySet<string> = new Set(RULES.map(r => r.module))

/** Wie weit `audit_log` ein Modul überhaupt abdeckt. */
export type Coverage = 'voll' | 'teilweise' | 'keine'

/**
 * Module mit Regel, deren Regel aber nur einen Randbereich trägt: die Zahl
 * stimmt, sie beantwortet nur eine engere Frage als der Modulname verspricht.
 *
 * `timekeeping` ist der Fall, der beim ersten Blick aufs Dashboard in die Irre
 * führte: 23 Aktionen neben 4'000 lesen sich als "Zeiterfassung läuft nicht",
 * dabei schreibt das Ein- und Ausstempeln überhaupt nichts ins `audit_log`
 * (`agents/routers/timekeeping.py` auditiert nur `zeit_recorded_at_verworfen`
 * und `create_absence`). Gezählt werden ausschliesslich Admin-Eingriffe.
 */
const PARTIAL_COVERAGE: Record<string, string> = {
  timekeeping:
    'Ein- und Ausstempeln wird nicht protokolliert. Gezählt werden nur '
    + 'Admin-Eingriffe: Korrekturen freigeben oder ablehnen, Sammel-Einstempeln, '
    + 'Stundenexport, verworfene Zeitstempel.',
}

/**
 * Abdeckung eines Moduls. `keine` heisst: keine Regel zeigt auf dieses Modul,
 * es kann also nie Aktionen bekommen — Push-, Erinnerungs- und
 * Hintergrundmodule, dazu `ai`, `help_bot` und `kpis`. Deren Wirkung steht
 * woanders (LLM-Kosten, Error-Logs), nur eben nicht im Audit-Trail.
 */
export function moduleCoverage(module: string): Coverage {
  if (module in PARTIAL_COVERAGE) return 'teilweise'
  return RULE_MODULES.has(module) || module === UNMAPPED ? 'voll' : 'keine'
}

/** Erläuterung zu einer Teilabdeckung; undefined, wenn es nichts zu erklären gibt. */
export function coverageNote(module: string): string | undefined {
  return PARTIAL_COVERAGE[module]
}

/** Modul einer Aktion; UNMAPPED, wenn keine Regel greift. */
export function moduleOfAction(action: string): UsageModule {
  for (const r of RULES) if (r.test.test(action)) return r.module
  return UNMAPPED
}

// Lesbare Namen. Unbekannte Aktionen fallen auf eine mechanische Aufbereitung
// zurück (siehe actionLabel), erscheinen also nie als leere Zelle.
const ACTION_LABELS: Record<string, string> = {
  // ── Offerten ──
  admin_send_quote: 'Offerte versendet',
  admin_mark_quote_sent: 'Offerte als versendet markiert',
  admin_regenerate_quote: 'Offerte neu erzeugt',
  admin_update_quote: 'Offerte geändert',
  admin_quote_status: 'Offerten-Status gesetzt',
  admin_quote_links_gesperrt: 'Offerten-Links gesperrt',
  admin_add_variant: 'Offerten-Variante angelegt',
  admin_send_quote_reminder: 'Offerte: Erinnerung versendet',
  admin_dismiss_quote_reminder: 'Offerte: Erinnerung ohne Mail erledigt',
  admin_send_quote_thankyou: 'Offerte: Dankesmail versendet',
  admin_send_quote_rejection: 'Offerte: Absage versendet',
  admin_send_quote_order_confirmation: 'Auftragsbestätigung versendet',
  admin_create_quote_order_confirmation_pdf: 'Auftragsbestätigung als PDF erstellt',
  admin_update_quote_skonto_defaults: 'Skonto-Vorgaben geändert',
  admin_update_quote_validity: 'Gültigkeitsdauer der Offerten geändert',
  admin_create_quote_attachment_template: 'Offerten-Anhang angelegt',
  admin_delete_quote_attachment_template: 'Offerten-Anhang gelöscht',
  admin_create_special_position_template: 'Sonderposition angelegt',
  admin_update_special_position_template: 'Sonderposition geändert',
  admin_delete_special_position_template: 'Sonderposition gelöscht',
  admin_create_installation_template: 'Montage-Vorlage angelegt',
  admin_update_installation_template: 'Montage-Vorlage geändert',
  admin_delete_installation_template: 'Montage-Vorlage gelöscht',

  // ── Rechnungen ──
  admin_generate_invoice: 'Rechnung erzeugt',
  admin_generate_anzahlung: 'Anzahlungsrechnung erzeugt',
  // Rechnung ohne Projekt und ohne Rapport (docs/specs/admin-werkora-ch.md §8.2 a).
  // Eigener Eintrag statt derselbe Text: im Nutzungs-Dashboard soll sichtbar
  // bleiben, wie oft der Rapport-Zwang umgangen wurde.
  admin_generate_free_invoice: 'Rechnung ohne Projekt erzeugt',
  admin_send_invoice: 'Rechnung versendet',
  admin_mark_invoice_sent: 'Rechnung als versendet markiert',
  admin_mark_invoice_paid: 'Rechnung als bezahlt markiert',
  admin_unmark_invoice_paid: 'Zahlung zurückgenommen',
  admin_archive_invoice: 'Rechnung archiviert',
  admin_send_mahnung: 'Mahnung versendet',
  admin_set_mahnstopp: 'Mahnstopp gesetzt/aufgehoben',
  admin_set_invoice_texte: 'Rechnungstext geändert',
  admin_send_zahlungserinnerung: 'Zahlungserinnerung versendet',

  // ── Nachbetreuung ──
  admin_send_aftersales: 'Nachbetreuung versendet',
  admin_update_aftersales: 'Nachbetreuung geändert',
  admin_cancel_aftersales: 'Nachbetreuung storniert',
  admin_reactivate_aftersales: 'Nachbetreuung reaktiviert',
  admin_regenerate_aftersales: 'Nachbetreuung neu erzeugt',

  // ── Zeit & Personal ──
  admin_approve_correction: 'Korrektur freigegeben',
  admin_reject_correction: 'Korrektur abgelehnt',
  admin_bulk_clock_in: 'Sammel-Einstempelung',
  admin_export_timesheets: 'Stundenrapport exportiert',
  admin_approve_absence: 'Absenz freigegeben',
  admin_create_absence: 'Absenz für Mitarbeiter erfasst',
  admin_update_absence: 'Absenz geändert',
  admin_delete_absence: 'Absenz storniert',
  admin_reject_absence: 'Absenz abgelehnt',

  // ── bexio-Anbindung (Reiter «bexio» der Betreiber-Seite) ──
  bexio_token_set: 'bexio: Token gesetzt',
  bexio_defaults_set: 'bexio: Konten/Einstellungen gespeichert',
  bexio_connection_deleted: 'bexio: Verbindung getrennt',
  bexio_job_retry: 'bexio: Auftrag erneut versucht',
  bexio_job_retry_all: 'bexio: alle Aufträge erneut versucht',
  bexio_contact_linked: 'bexio: Kontakt zugeordnet',
  bexio_invoice_cancelled: 'bexio: Rechnung storniert',
  bexio_invoice_cancel_confirmed: 'bexio: Storno bestätigt',
  bexio_invoice_enqueued: 'bexio: Rechnung nachgereicht',
  bexio_pdfs_resend: 'bexio: PDFs nachgereicht',
  bexio_oauth_started: 'bexio: Verbindung gestartet (OAuth)',
  bexio_oauth_connected: 'bexio: verbunden (OAuth)',
  ms_oauth_started: 'Microsoft 365: Verbindung gestartet',
  ms_oauth_link_created: 'Microsoft 365: Link für den Betrieb erzeugt',
  ms_oauth_link_sent: 'Microsoft 365: Link per Mail gesendet',
  ms_connected: 'Microsoft 365: verbunden',
  ms_adminconsent: 'Microsoft 365: als Administrator freigegeben',
  ms_disconnected: 'Microsoft 365: Verbindung getrennt',
  ms_testmail: 'Microsoft 365: Testmail gesendet',
  bexio_payment_pulled: 'bexio: Zahlung übernommen',

  // ── Einsatzplanung ──
  admin_create_appointment: 'Termin angelegt',
  admin_update_appointment: 'Termin geändert',
  admin_send_appointment_notice: 'Termin an Kunden gesendet',
  admin_delete_appointment: 'Termin gelöscht',

  // ── Material & Lager ──
  admin_create_material: 'Artikel angelegt',
  admin_update_material: 'Artikel geändert',
  admin_deactivate_material: 'Artikel archiviert',
  admin_reactivate_material: 'Artikel zurückgeholt',
  admin_material_image: 'Artikelbild hochgeladen',
  admin_material_image_delete: 'Artikelbild gelöscht',
  admin_stock_adjust: 'Lagerbestand korrigiert',
  admin_stock_delivery: 'Lieferung gebucht',
  admin_reorder_draft_send: 'Bestellung an Lieferant',
  admin_reorder_draft_discard: 'Bestellvorschlag verworfen',
  admin_stock_count_create: 'Inventur angelegt',
  admin_stock_count_close: 'Inventur abgeschlossen',
  admin_stock_count_abort: 'Inventur abgebrochen',
  admin_stock_count_export: 'Inventur exportiert',
  admin_stock_count_plan_set: 'Zählplan gespeichert',
  admin_stock_count_plan_delete: 'Zählplan gelöscht',
  admin_stock_count_tranche: 'Zähl-Tranche angelegt',
  admin_stock_anomaly_ignore: 'Auffälligkeit ignoriert',
  admin_add_frequent_material: 'Häufiger Artikel hinzugefügt',
  admin_remove_frequent_material: 'Häufiger Artikel entfernt',
  admin_create_unit: 'Einheit angelegt',
  admin_delete_unit: 'Einheit gelöscht',
  admin_create_supplier: 'Lieferant angelegt',
  admin_update_supplier: 'Lieferant geändert',
  admin_delete_supplier: 'Lieferant gelöscht',
  admin_upsert_pricing_rule: 'Preisregel gespeichert',
  admin_update_pricing_rule: 'Preisregel geändert',
  admin_delete_pricing_rule: 'Preisregel gelöscht',

  // ── Projekte & Kunden ──
  admin_create_project: 'Projekt angelegt',
  admin_update_project: 'Projekt geändert',
  admin_set_project_status: 'Projekt-Status gesetzt',
  admin_close_project: 'Projekt geschlossen',
  admin_reopen_project: 'Projekt wiedereröffnet',
  // ── Garantiefälle ──
  admin_create_warranty_case: 'Garantiefall gemeldet',
  admin_update_warranty_case: 'Garantiefall bearbeitet',
  admin_create_warranty_project: 'Reparatur-Projekt aus Garantiefall angelegt',
  // ── Hagelschaden ──
  admin_update_hagelschaden: 'Hagelschaden-Fall bearbeitet',
  delivery_note_assign: 'Lieferschein einem Projekt zugeordnet',
  admin_discard_delivery_note: 'Lieferschein im Eingang verworfen',
  fehlt_meldung_neu: 'Fehlt etwas: gemeldet (App)',
  fehlt_meldung_zurueckgezogen: 'Fehlt etwas: zurückgezogen (App)',
  fehlt_meldung_erledigt: 'Fehlt etwas: erledigt',
  // ── Mail-Eingang ──
  mail_eingang_uebernommen: 'Mail-Eingang: Vorschlag übernommen',
  mail_eingang_verworfen: 'Mail-Eingang: als nicht für Werkora verworfen',
  mail_eingang_aufgabe_geaendert: 'Mail-Eingang: Aufgabe der Mail umgestellt',
  eingang_zustaendigkeiten_set: 'Eingang: Zuständigkeiten und Startansicht gesetzt',
  mail_eingang_antwort_gesendet: 'Mail-Eingang: Antwort an den Absender gesendet',
  mail_eingang_vorlage_gespeichert: 'Mail-Eingang: Antwort-Vorlage gespeichert',
  mail_eingang_vorlage_zurueckgesetzt: 'Mail-Eingang: Antwort-Vorlage zurückgesetzt',
  mail_eingang_config_set: 'Mail-Eingang: Postfach und Absenderschranke gesetzt',
  einsatz_meldung_kunde: 'Servicebegleitung: Kunde über Ankunft informiert',
  service_begleitung_config_set: 'Servicebegleitung: Werkzeuge und Depot gesetzt',
  terminanfrage_gesendet: 'Servicebegleitung: Termine zur Wahl gesendet',
  terminanfrage_gewaehlt: 'Servicebegleitung: Kunde hat Termin gewählt',
  terminanfrage_keiner_passt: 'Servicebegleitung: Kunde meldet «kein Termin passt»',
  terminanfrage_zurueckgezogen: 'Servicebegleitung: Terminanfrage zurückgezogen',
  kundenlink_gesperrt: 'Servicebegleitung: Kundenlink gesperrt',
  termindauer_geaendert: 'Servicebegleitung: Dauer-Vorgaben geändert',
  termin_farben_geaendert: 'Einsatzplanung: Terminfarben geändert',
  rapport_bot_prompt_geaendert: 'Betreiber: Fachgebiet des Rapport-Bots geändert',
  admin_update_hagelschaden_dispo_parameter: 'Hagelschaden: Dauer-Parameter geändert',
  admin_hagelschaden_dispo_plan: 'Hagelschaden: Tourenplan berechnet',
  admin_hagelschaden_dispo_vormerken: 'Hagelschaden: Plan vorgemerkt',
  admin_hagelschaden_dispo_vormerkung: 'Hagelschaden: Vormerkung geändert',
  admin_hagelschaden_dispo_verwerfen: 'Hagelschaden: Vormerkung verworfen',
  admin_hagelschaden_dispo_freigabe: 'Hagelschaden: Einsätze freigegeben',
  admin_hagelschaden_dispo_tourenblatt: 'Hagelschaden: Tourenblatt gedruckt',
  admin_delete_project_file: 'Projektdatei entfernt',
  admin_create_project_approval: 'Visierung angefordert',
  admin_approve_project_approval: 'Visierung erteilt',
  admin_reject_project_approval: 'Visierung abgelehnt',
  admin_create_customer: 'Kunde angelegt',
  admin_update_customer: 'Kunde geändert',
  admin_delete_customer: 'Kunde gelöscht',
  // Der Monteur trägt die Adresse vom Einsatz aus nach — der einzige Schreibzugriff
  // der Mitarbeiter-PWA auf den Kundenstamm (Spec kunden-email-erfassen.md).
  user_set_customer_email: 'Kunden-E-Mail erfasst',
  admin_create_reminder: 'Erinnerung gesetzt',
  admin_update_reminder: 'Erinnerung geändert oder abgehakt',
  admin_delete_reminder: 'Erinnerung gelöscht',

  // ── Benutzer & Stammdaten ──
  admin_create_staff: 'Mitarbeiter angelegt',
  admin_update_staff: 'Mitarbeiter geändert',
  staff_austritt: 'Austritt erfasst',
  staff_wiedereintritt: 'Mitarbeiter wieder aktiviert',
  admin_upsert_staff_role: 'Funktion gespeichert',
  admin_delete_staff_role: 'Funktion gelöscht',
  admin_reorder_staff_roles: 'Funktionen sortiert',
  admin_upload_staff_file: 'Personalordner: Datei abgelegt',
  datenuebergabe_upload: 'Datenübergabe: Dateien an Werkora übergeben',
  indirect_material_anlegen: 'Betriebsmaterial: Werkzeug angelegt',
  indirect_material_aendern: 'Betriebsmaterial: Werkzeug geändert',
  indirect_material_buchen: 'Betriebsmaterial: umgebucht',
  indirect_material_ausscheiden: 'Betriebsmaterial: Werkzeug ausgeschieden',
  indirect_material_bild: 'Betriebsmaterial: Foto abgelegt',
  indirect_material_bild_entfernen: 'Betriebsmaterial: Foto entfernt',
  indirect_material_dateien: 'Betriebsmaterial: Dokumente abgelegt',
  indirect_material_datei_loeschen: 'Betriebsmaterial: Dokument gelöscht',
  indirect_material_import: 'Betriebsmaterial: Liste importiert',
  indirect_material_fahrzeug_anlegen: 'Betriebsmaterial: Fahrzeug angelegt',
  indirect_material_fahrzeug_aendern: 'Betriebsmaterial: Fahrzeug geändert',
  indirect_material_fahrzeug_bild: 'Betriebsmaterial: Fahrzeugfoto abgelegt',
  indirect_material_fahrzeug_bild_entfernen: 'Betriebsmaterial: Fahrzeugfoto entfernt',
  indirect_material_uebergabe_anlegen: 'Betriebsmaterial: Übergabe angelegt',
  indirect_material_ruecknahme_anlegen: 'Betriebsmaterial: Rücknahme angelegt',
  indirect_material_uebergabe_abschliessen: 'Betriebsmaterial: Übergabe/Rücknahme abgeschlossen',
  indirect_material_uebergabe_erinnern: 'Betriebsmaterial: an Bestätigung erinnert',
  indirect_material_uebergabe_stornieren: 'Betriebsmaterial: Übergabe/Rücknahme storniert',
  indirect_material_melden: 'Betriebsmaterial: Defekt/Verloren gemeldet (App)',
  indirect_material_meldung_uebernehmen: 'Betriebsmaterial: Meldung übernommen',
  indirect_material_meldung_erledigen: 'Betriebsmaterial: Meldung erledigt',
  indirect_material_meldung_aendern: 'Betriebsmaterial: Meldung geändert (App)',
  indirect_material_meldung_zurueckziehen: 'Betriebsmaterial: Meldung zurückgezogen (App)',
  indirect_material_inventur_starten: 'Betriebsmaterial: Inventur gestartet',
  indirect_material_inventur_einreichen: 'Betriebsmaterial: Inventur eingereicht',
  indirect_material_inventur_abschliessen: 'Betriebsmaterial: Inventur abgeschlossen',
  indirect_material_inventur_abbrechen: 'Betriebsmaterial: Inventur abgebrochen',
  admin_delete_staff_file: 'Personalordner: Datei gelöscht',
  admin_create_filiale: 'Filiale angelegt',
  admin_update_filiale: 'Filiale geändert',
  admin_create_ferien_zeile: 'Ferienplanung: Gruppe, Sperrfrist oder Regel angelegt',
  admin_update_ferien_zeile: 'Ferienplanung: Gruppe, Sperrfrist oder Regel geändert',
  admin_delete_ferien_zeile: 'Ferienplanung: Gruppe, Sperrfrist oder Regel gelöscht',
  admin_update_ferien_konto: 'Ferienkonto: Übertrag oder Korrektur geändert',
  admin_ferien_kuerzen: 'Ferien wegen Krankheit gekürzt',
  admin_ferien_jahresabschluss: 'Ferienkonten: Jahresabschluss',
  admin_create_skill: 'Skill angelegt',
  admin_update_skill: 'Skill geändert',
  admin_delete_skill: 'Skill gelöscht',
  admin_set_staff_skill: 'Skill am Mitarbeiter geändert',
  admin_set_project_skills: 'Skills am Projekt geändert',
  admin_create_user: 'Benutzer angelegt',
  admin_update_user: 'Benutzer geändert',
  admin_anonymize_user: 'Benutzer anonymisiert',
  admin_set_beta_tester: 'Beta-Tester gesetzt',
  admin_set_user_permissions: 'Zusatzrechte geändert',
  admin_set_user_password: 'Passwort gesetzt',
  admin_generate_pin: 'PIN erzeugt',
  admin_user_sperren: 'Benutzer gesperrt',
  admin_user_entsperren: 'Benutzer entsperrt',
  admin_user_geraet_entfernen: 'Gerät abgemeldet',
  // MFA der Betreiber-Konten (docs/specs/betreiber-mfa.md §6.8)
  mfa_aktiviert: 'Zwei-Faktor-Anmeldung eingeschaltet',
  mfa_codes_neu: 'Wiederherstellungscodes erzeugt',
  mfa_code_eingeloest: 'Wiederherstellungscode eingelöst',
  mfa_passkey_neu: 'Passkey eingerichtet',
  mfa_passkey_entfernt: 'Passkey entfernt',

  // ── Rapporte ──
  log_report: 'Rapport erfasst',
  create_aggregate_report: 'Gesamtrapport erstellt',
  dissolve_aggregate_report: 'Gesamtrapport aufgelöst',
  accept_aggregate_report: 'Gesamtrapport ohne Unterschrift abgeschlossen',
  report_set_partial: 'Rapport in die Teilrapport-Serie aufgenommen',
  report_unset_partial: 'Rapport aus der Teilrapport-Serie gelöst',
  report_kleinmaterial_recorded: 'Kleinmaterial erfasst',
  report_ersatzteile_recorded: 'Ersatzteile erfasst',
  admin_paper_rapport_pdf: 'Papier-Rapport erzeugt',

  // ── Offerten (Fortsetzung) ──
  admin_create_quote: 'Offerte angelegt',
  admin_extract_quote_pdf: 'Offerte aus PDF gelesen',

  // ── Zahlungsabgleich ──
  admin_reconcile_camt: 'camt-Datei abgeglichen',

  // ── Projektentwürfe & Aufgaben ──
  user_create_project_draft: 'Projektentwurf erfasst',
  // Kein Konto dahinter: die Anfrage kam über das öffentliche Formular
  // (docs/specs/oeffentliche-projektanfrage.md). Im Dashboard trotzdem unter
  // 'grundfunktion' wie die Mitarbeiter-Erfassung — es ist dieselbe Zeile in
  // derselben Liste, nur auf einem anderen Weg entstanden.
  public_create_project_draft: 'Projektentwurf über Anfrageformular',
  admin_convert_project_draft: 'Projektentwurf übernommen',
  admin_reject_project_draft: 'Projektentwurf abgelehnt',
  // Kein Konto dahinter: der Kunde antwortet über den Link aus der Umfrage-Mail.
  public_rueckmeldung: 'Kunden-Rückmeldung eingegangen',
  admin_set_project_beschaffung: 'Beschaffungsstatus gesetzt',
  admin_create_project_task_template: 'Aufgaben-Vorlage angelegt',
  admin_update_project_task_template: 'Aufgaben-Vorlage geändert',
  admin_delete_project_task_template: 'Aufgaben-Vorlage gelöscht',

  // ── Einsatzplanung (Fortsetzung) ──
  admin_update_project_schedule: 'Einsatzplan geändert',
  admin_export_schedule_pdf: 'Einsatzplan exportiert',

  // ── Zeit (Fortsetzung) ──
  create_absence: 'Absenz erfasst',
  withdraw_absence: 'Absenz-Antrag zurückgezogen',
  zeit_recorded_at_verworfen: 'Zeitstempel verworfen',

  // ── Material (Fortsetzung) ──
  admin_import_materials: 'Artikel importiert',
  admin_material_cleanup_bulk: 'Artikel-Bereinigung (Sammel)',
  admin_material_vk_bulk_increase: 'VK-Massenänderung',
  admin_rename_unit: 'Einheit umbenannt',

  // ── Datensicherung ──
  admin_document_backup_start: 'Datensicherung gestartet',
  admin_document_backup_cancel: 'Datensicherung abgebrochen',
  admin_document_backup_erinnerung: 'Datensicherung: Erinnerung eingestellt',

  // ── Kalibrierung durch den Betreiber (admin.werkora.ch) ──
  admin_update_tenant_modules: 'Module geändert',
  admin_update_tenant_feature: 'Feature-Flag geändert',
  admin_update_tenant_scheduling: 'Einsatzplan-Konfiguration geändert',
  admin_update_tenant_travel_cost: 'Wegkosten-Tabelle geändert',
  superadmin_push_send: 'Test-Push versendet',
  support_ticket_update: 'Support-Meldung bearbeitet',
  support_ticket_reply: 'Support-Meldung beantwortet',
  support_ticket_addendum: 'Support-Meldung ergänzt (Melder)',
  support_ticket_answer: 'Rückfrage des Supports beantwortet',
  support_ticket_remind: 'An offene Support-Rückfrage erinnert',
  // Feature-Anfragen (docs/specs/feature-anfragen.md §10.5) — Triage durch den
  // Betreiber, im Mandanten der Anfrage protokolliert.
  feature_request_erfasst: 'Feature-Anfrage im Auftrag erfasst',
  feature_request_aus_support: 'Support-Meldung als Feature-Anfrage übernommen',
  feature_request_triage: 'Feature-Anfrage triagiert',
  newsletter_send: 'Newsletter versendet',
  // Kunden-Rückmeldung (docs/specs/kunden-rueckmeldung-kampagne.md §8) — im
  // Mandanten des Betreibers protokolliert, nicht in dem der Kunden.
  rueckmeldung_testmail: 'Kunden-Rückmeldung: Testmail',
  rueckmeldung_versand: 'Kunden-Rückmeldung: Versand gestartet',
  rueckmeldung_stopp: 'Kunden-Rückmeldung: Versand angehalten',

  // ── Datenpflege im Büro-Assistenten ──
  datenpflege_kunde_zusammenfuehren: 'Datenpflege: Kunden zusammengeführt',
  datenpflege_projekt_zusammenfuehren: 'Datenpflege: Projekte zusammengeführt',
  datenpflege_aufraeumen: 'Datenpflege: Datenleichen aufgeräumt',
  datenpflege_rueckgaengig: 'Datenpflege: rückgängig gemacht',

  // ── Buchhaltungsassistent (Reiter «Regeln») ──
  kontierungs_regel_geaendert: 'Buchhaltung: Regel geändert',

  // ── Roher DSGVO-Audit-Trail aus db/ ──
  INSERT: 'Datensatz angelegt (Audit)',
  UPDATE: 'Datensatz geändert (Audit)',
  DELETE: 'Datensatz gelöscht (Audit)',
  ANONYMIZE: 'Datensatz anonymisiert (Audit)',
}

/**
 * Alle Aktionen, die der Code heute schreibt. Wird von
 * tests/unit/test_usage_taxonomy.py gegen agents/ geprüft — eine neue Aktion
 * ohne Eintrag hier macht die CI rot. Reihenfolge: alphabetisch.
 */
export const KNOWN_ACTIONS: readonly string[] = Object.keys(ACTION_LABELS).sort()

/**
 * Lesbarer Name. Unbekanntes wird mechanisch aufbereitet
 * (`admin_foo_bar` → `Foo bar`), damit eine neue Aktion nie als leere oder
 * rohe Zelle erscheint.
 */
export function actionLabel(action: string): string {
  const known = ACTION_LABELS[action]
  if (known) return known
  const words = action.replace(/^admin_/, '').replace(/_/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** True für die Sammeltöpfe: die kann ein Mandant nicht ein- oder ausschalten. */
export function isPseudoModule(module: string): boolean {
  return module === UNMAPPED || module in PSEUDO_MODULES
}

/** Anzeigename eines Moduls: Pseudomodul-Text, sonst der Rohschlüssel. */
export function moduleLabel(module: string): string {
  if (module === UNMAPPED) return 'nicht zugeordnet'
  return PSEUDO_MODULES[module] ?? module
}
