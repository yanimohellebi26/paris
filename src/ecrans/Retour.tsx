import { useMemo } from "react";
import { dateCourte } from "../lib/langue";
import type { Position } from "../lib/lieux";
import { nuitDeFete, rentrer, useTransports } from "../lib/rentrer";
import { usePage } from "./contexte";

/** Last metros and night buses around a point, with the day the timetable was read and the day it ends. */
export function Retour({ de, jour }: { de: Position; jour: string }) {
  const { t, langue } = usePage();
  const tout = useTransports();
  const r = useMemo(() => tout && rentrer(tout, de, jour), [tout, de, jour]);
  if (!tout) return null;
  return (
    <>
      {r ? (
        <>
          {nuitDeFete(jour) && <p className="alerte">{t.fete}</p>}
          <p className="sorte">{t.dernierMetro(r.station, t.distance(r.distance))}</p>
          <table className="metros">
            <tbody>
              {r.metros.map((m) => (
                <tr key={m.ligne + m.vers}>
                  <th scope="row">{m.heure}</th>
                  <td>{t.ligne} {m.ligne} {t.vers} {m.vers}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {r.noctilien.length > 0 && (
            <>
              <p className="sorte bus">{t.noctilien}</p>
              <ul>
                {r.noctilien.slice(0, 4).map((n) => <li key={n.nom}><strong>{n.lignes.join(", ")}</strong> {t.noctilienPied(n.nom, t.distance(n.distance))}</li>)}
              </ul>
            </>
          )}
        </>
      ) : (
        <p>{t.perime}</p>
      )}
      <p className="note">{r && `${t.horairesPrevus(dateCourte(tout.releve, langue), dateCourte(tout.valable.au, langue))} `}<a href={tout.verifier} target="_blank" rel="noreferrer">{t.verifier}</a></p>
    </>
  );
}
