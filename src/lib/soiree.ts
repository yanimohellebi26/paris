/** An evening in two stops: a bar, then live music or a club, and the walk between them. */
import { danse, dansZone, metres, musiqueVivante, saPhoto, type Position, type Zone } from "./lieux";
import { JOUR, statut, type Moment } from "./nuit";
import type { Lieu } from "./types";

export type Suite = "danser" | "concerts";

/** Streets are not straight: a third more than the crow flies, at 4.8 km/h. An estimate, said to be one. */
export const aPied = (a: Position, b: Position): number => Math.max(1, Math.ceil((metres(a, b) * 1.3) / 80));

/** Beyond that, people take the metro. */
const MARCHE_MAX = 25;

/**
 * How much we know of a place at that moment: 0 open on checked hours, 1 likely (hours to confirm that say open), 2 unknown.
 * null: closed, as far as we know.
 */
export function certitude(l: Lieu, m: Moment): 0 | 1 | 2 | null {
  const s = statut(l, m);
  // Half an hour before closing, nobody comes in.
  if (s.etat === "ouvert") return (s.ferme ?? Infinity) >= m.minute + 30 ? 0 : null;
  if (s.etat === "inconnu") return 2;
  if (s.etat === "ferme") return null;
  return s.soir && s.soir[0] <= m.minute && s.soir[1] >= m.minute + 30 ? 1 : null;
}

function ranger(lieux: readonly Lieu[], m: Moment, loin: (l: Lieu) => number): Lieu[] {
  const notes = lieux.flatMap((l) => {
    const c = certitude(l, m);
    return c === null ? [] : [{ l, c, photo: saPhoto(l) ? 0 : 1, d: loin(l) }];
  });
  return notes.sort((a, b) => a.c - b.c || a.photo - b.photo || a.d - b.d).map((x) => x.l);
}

const estBar = (l: Lieu) => (l.type === "bar" || l.type === "pub") && !danse(l);
const estSuite = (l: Lieu, s: Suite) => (s === "danser" ? danse(l) : musiqueVivante(l) && l.type !== "club");

/** Bars of the area for the first drink: those known to be open first, then the likely ones. */
export const premiers = (lieux: readonly Lieu[], zone: Zone, m: Moment): Lieu[] => ranger(lieux.filter((l) => estBar(l) && dansZone(l, zone)), m, (l) => metres(l, zone));

/** Where to go next, within a walk. */
export const suivants = (lieux: readonly Lieu[], de: Lieu, suite: Suite, m: Moment): Lieu[] =>
  ranger(lieux.filter((l) => l !== de && estSuite(l, suite) && aPied(de, l) <= MARCHE_MAX), m, (l) => metres(l, de));

export const HEURE_BAR = 20 * 60 + 30;
/** Clubs fill up after midnight; concerts begin early. */
export const heureSuite = (s: Suite): number => (s === "danser" ? JOUR : 21 * 60 + 30);
