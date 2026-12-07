import type { ProjectUpcomingAppointment } from '../../api/admin/projects'
import { nextAppointmentSummary } from './projectAppointments'
import { crewMembers, type StaffLite } from './scheduleShared'

// Tooltip der Terminliste eines Projekts (ProjectTermine.tsx).

/** Tooltip: alle gezeigten Termine mit vollen Namen, eine Zeile je Termin. */
export function termineTitle(appts: ProjectUpcomingAppointment[], staff: StaffLite[], total: number): string {
  const lines = appts.map(a => {
    const n = nextAppointmentSummary(a)
    const names = crewMembers(a, staff).map(m => m.name).join(', ')
    return `${n.when} · ${n.what}${names ? ` — ${names}` : ''}`
  })
  if (total > appts.length) lines.push(`… und ${total - appts.length} weitere`)
  return lines.join('\n')
}
