import { isOpenTicket, type MySupportTicket } from '../api/support'

// Reihenfolge der eigenen Support-Meldungen (MyTickets.tsx).

/** Rückfragen an mich zuerst, dann die übrigen offenen, dann die erledigten;
 *  innerhalb der Gruppen die Reihenfolge des Servers (neueste zuerst). Reine
 *  Funktion — exportiert für den Test. */
export function sortOpenFirst(tickets: MySupportTicket[]): MySupportTicket[] {
  return [
    ...tickets.filter(t => t.waits_on_me),
    ...tickets.filter(t => isOpenTicket(t) && !t.waits_on_me),
    ...tickets.filter(t => !isOpenTicket(t)),
  ]
}
