import { ProjectChoiceOption } from '../api/chat'

/**
 * Beschriftung eines Projekt-Auswahlknopfs.
 *
 * Die ADRESSE steht mit drauf, nicht nur die Projektnummer: Der Monteur
 * unterscheidet zwei gleichnamige Liegenschaften über sie — auf die reine
 * Nummernfrage antwortete er deshalb mit der Adresse, und das war die Antwort,
 * an der die Zuordnung vorher zerbrach.
 */
export function projectChoiceLabel(opt: ProjectChoiceOption): string {
  const detail = [opt.object_name, opt.object_address].filter(Boolean).join(', ')
  const number = opt.project_number || 'ohne Nummer'
  return detail ? `${number} — ${detail}` : number
}
