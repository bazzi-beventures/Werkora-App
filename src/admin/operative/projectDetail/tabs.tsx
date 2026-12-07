// Barrel für die Projektdetail-Tabs — die Implementierungen liegen je Tab in
// einer eigenen Datei (types.ts, FileSection.tsx, DocumentsTab.tsx, …).
// Bestehende Importe über './projectDetail/tabs' bleiben dadurch gültig; Konstanten
// und Hilfsfunktionen kommen direkt aus ihrer Datei (Fast Refresh, react-refresh).
export type { ProjectFileCategory, ProjectFile, ProjectQuote, ProjectInvoice, ProjectReport, ProjectTask, ProjectApproval } from './types'
export { CATEGORY_LABELS } from './FileSection'
export { DocumentsTab, SupplierDocumentsTab } from './DocumentsTab'
export { QuotesTab } from './QuotesTab'
export { ReportsTab } from './ReportsTab'
export { InvoicesTab } from './InvoicesTab'
export { ApprovalsTab } from './ApprovalsTab'
export { TasksTab } from './TasksTab'
