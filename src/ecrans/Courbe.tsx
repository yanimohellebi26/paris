import { useMemo } from "react";
import { heure, nombre } from "../lib/langue";
import { courbe, DEBUT_NUIT, FIN_NUIT, JOUR, PAS } from "../lib/nuit";
import { usePage } from "./contexte";

const LONGUEUR = FIN_NUIT - DEBUT_NUIT;
const place = (minute: number) => `${((minute - DEBUT_NUIT) / LONGUEUR) * 100}%`;
const REPERES = [18, 20, 22, 24, 26, 28].map((h) => h * 60);

/** How many places are open through the night. It is also the control that sets the hour of the page. */
export function Courbe({ ouverts }: { ouverts: number }) {
  const { t, langue, donnees, moment, maintenant, choisir } = usePage();
  const points = useMemo(() => courbe(donnees.lieux, moment.jour), [donnees, moment.jour]);
  const max = Math.max(1, ...points.map((p) => p.ouverts));
  // Nobody says when they open: a flat line would say that everything is closed.
  const vide = points.every((p) => !p.ouverts);
  const minute = Math.min(FIN_NUIT, Math.max(DEBUT_NUIT, moment.minute));

  return (
    <div className="courbe">
      <div className="courbe-dessin" aria-hidden="true">
        {points.slice(0, -1).map((p) => (
          <i
            key={p.minute}
            className={minute >= p.minute && minute < p.minute + PAS ? "ici" : undefined}
            style={{ height: vide ? "12%" : `${Math.max(2, (p.ouverts / max) * 100)}%` }}
          />
        ))}
        <b style={{ left: place(minute) }} />
      </div>
      <input
        type="range"
        min={DEBUT_NUIT}
        max={FIN_NUIT}
        step={15}
        value={minute}
        aria-label={t.heure}
        aria-valuetext={`${heure(moment.minute, langue)}, ${nombre(ouverts, langue)} ${t.ouverts(ouverts)}`}
        onChange={(e) => choisir(Number(e.target.value))}
      />
      <div className="courbe-heures" aria-hidden="true">
        {REPERES.map((m) => (
          <span key={m} style={{ left: place(m) }}>{m === JOUR ? (langue === "fr" ? "0 h" : "12 am") : heure(m, langue)}</span>
        ))}
        {maintenant.minute >= DEBUT_NUIT && maintenant.minute !== moment.minute && <em style={{ left: place(maintenant.minute) }} />}
      </div>
    </div>
  );
}
