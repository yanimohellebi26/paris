import { heure, moisCourt, plage } from "../lib/langue";
import { coin, metres, saPhoto, type Position } from "../lib/lieux";
import { JOUR, statut, type Moment } from "../lib/nuit";
import type { Lieu } from "../lib/types";
import { lienLieu, suivre } from "./adresse";
import { usePage } from "./contexte";

/** The one thing that decides at this hour: until when, or how little we know of it. */
export function Quand({ lieu, a }: { lieu: Lieu; a?: Moment }) {
  const { t, langue, moment: page } = usePage();
  const moment = a ?? page;
  const s = statut(lieu, moment);
  switch (s.etat) {
    case "inconnu":
      return <span className="quand muet">{t.inconnu}</span>;
    case "aconfirmer":
      return (
        <span className="quand doute">
          {t.aConfirmer} <strong>{s.soir ? plage(s.soir, langue) : t.ferme}</strong> <small>OpenStreetMap, {moisCourt(lieu.horairesDu!, langue)}</small>
        </span>
      );
    case "ferie":
      return <span className="quand doute">{t.dhabitude} <strong>{s.soir ? plage(s.soir, langue) : t.ferme}</strong> <small>{t.aConfirmer}</small></span>;
    case "ouvert":
      return <span className="quand ouvert">{s.ferme === null ? <strong>{t.toujours}</strong> : <>{t.jusqua} <strong>{heure(s.ferme, langue)}</strong></>}</span>;
    case "ferme":
      return s.ouvre !== null && s.ouvre < moment.minute + JOUR / 2
        ? <span className="quand">{t.ouvre} <strong>{heure(s.ouvre, langue)}</strong></span>
        : <span className="quand muet">{t.ferme}</span>;
  }
}

/** 160 px squares, made by hand with each new photo (docs/DONNEES.md); a test says when one is missing. */
export const vignetteDe = (fichier: string) => `photos/vignettes/${fichier.split("/").pop()}`;

function Vignette({ lieu }: { lieu: Lieu }) {
  if (!saPhoto(lieu)) return null;
  return <img className="vignette" src={`/${vignetteDe(lieu.photo!.fichier)}`} alt="" width="60" height="60" loading="lazy" decoding="async" />;
}

export function Rang({ lieu, a, de, vers, actif, onSurvol, vignette, rue }: {
  lieu: Lieu;
  /** Another moment than that of the page. */
  a?: Moment;
  de?: Position | null;
  /** Address of the place's page; the map screen keeps its own filters in it. */
  vers?: string;
  actif?: boolean;
  onSurvol?: (id: string | null) => void;
  /** Shows the photo of the place, when it has one of its own. */
  vignette?: boolean;
  /** The street rather than the area, on a page about one area. */
  rue?: boolean;
}) {
  const { t, langue, h } = usePage();
  const ou = (rue && lieu.adresse?.split(",")[0]) || coin(lieu);
  return (
    <li>
      <a
        className={actif ? "rang actif" : "rang"}
        href={vers ?? lienLieu(lieu, langue, { h })}
        onClick={suivre}
        onMouseEnter={onSurvol && (() => onSurvol(lieu.id))}
        onMouseLeave={onSurvol && (() => onSurvol(null))}
        onFocus={onSurvol && (() => onSurvol(lieu.id))}
        onBlur={onSurvol && (() => onSurvol(null))}
      >
        {vignette && <Vignette lieu={lieu} />}
        <span className="qui">
          <strong>{lieu.nom}</strong>
          <span>{t.type[lieu.type]}, {ou}{de && `, ${t.distance(metres(de, lieu))}`}</span>
        </span>
        <Quand lieu={lieu} a={a} />
      </a>
    </li>
  );
}
