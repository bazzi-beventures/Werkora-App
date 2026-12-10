// Beim Mitarbeiter nur ein Link (E8a, Spec §6.4): «Fahrzeug: Bus 3 →», bei nur
// persönlichem Werkzeug «Werkzeug: 6 Positionen →». Keine Maske, keine Liste. Mit
// `hinweis` die Zeile im Austritt-Dialog: «Noch zugeteilt: …» — ein Hinweis, keine
// Sperre, der Austritt kann vor der Rückgabe liegen.
import { useQuery } from '@tanstack/react-query'
import { getImPerson } from '../../api/admin/indirectMaterialUebergaben'
import { queryClient } from '../../shared/queryClient'
import { IM_KEY } from './imModell'
import './imPersonLink.css'

export function ImPersonLink({ staffId, onOeffnen, hinweis = false }: {
  staffId: string
  /** Sprung nach «Material / Lager» (siehe `parseStammSprung`). */
  onOeffnen: (ziel: string) => void
  hinweis?: boolean
}) {
  const { data } = useQuery({ queryKey: [...IM_KEY, 'person', staffId], queryFn: () => getImPerson(staffId) }, queryClient)
  if (!data || (data.fahrzeuge.length === 0 && data.werkzeug_positionen === 0)) return null
  const werkzeug = data.werkzeug_positionen === 1 ? '1 Werkzeug' : `${data.werkzeug_positionen} Werkzeuge`

  const links = (
    <>
      {data.fahrzeuge.map(f => (
        <button key={f.id} type="button" className="im-person-link" onClick={() => onOeffnen(`fahrzeuge:${f.id}`)}>
          {hinweis ? f.name : `Fahrzeug: ${f.name}`} →
        </button>
      ))}
      {data.werkzeug_positionen > 0 && (
        <button type="button" className="im-person-link" onClick={() => onOeffnen(`werkzeug:person:${staffId}`)}>
          {hinweis ? werkzeug : `Werkzeug: ${werkzeug}`} →
        </button>
      )}
    </>
  )
  return hinweis
    ? <p className="im-person-hinweis">Noch zugeteilt: {links}</p>
    : <div className="im-person-zeile">{links}</div>
}
