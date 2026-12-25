/**
 * Time in Paris, and what is open at a given moment of the night.
 *
 * A night belongs to the day it starts on: 01:30 on Saturday is minute 1530 of Friday's night. Every minute below counts
 * from midnight of that first day, so nothing has to wrap around.
 */
import type { Lieu, Plage } from "./types";

export const JOUR = 1440;
const SEMAINE = 7 * JOUR;
/** Before six in the morning it is still last night. */
export const AUBE = 6 * 60;
/** The stretch of the night the site draws: 17:00 to 06:00. */
export const DEBUT_NUIT = 17 * 60;
export const FIN_NUIT = JOUR + AUBE;
/** During the day the site talks about tonight, at this time. */
const CE_SOIR = 20 * 60;

export interface Moment {
  /** Day the night started, YYYY-MM-DD. */
  jour: string;
  /** Minutes since midnight of `jour`; past 1440 after midnight. */
  minute: number;
}

const HORLOGE = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Paris",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export const plusJours = (jour: string, n: number): string =>
  new Date(Date.parse(`${jour}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** 0 = Monday. */
export const jourSemaine = (jour: string): number => (new Date(`${jour}T12:00:00Z`).getUTCDay() + 6) % 7;

/** What the clocks of Paris say, whatever the clock of the phone is set to. */
export function momentDe(date: Date): Moment {
  const p = Object.fromEntries(HORLOGE.formatToParts(date).map((x) => [x.type, x.value]));
  const jour = `${p.year}-${p.month}-${p.day}`;
  const minute = Number(p.hour) * 60 + Number(p.minute);
  return minute < AUBE ? { jour: plusJours(jour, -1), minute: minute + JOUR } : { jour, minute };
}

/** The moment shown when the visitor has not picked one: now at night, this evening during the day. */
export const momentParDefaut = (maintenant: Moment): Moment =>
  maintenant.minute >= DEBUT_NUIT ? maintenant : { jour: maintenant.jour, minute: CE_SOIR };

function paques(annee: number): string {
  const a = annee % 19, b = Math.floor(annee / 100), c = annee % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return `${annee}-${String(Math.floor(n / 31)).padStart(2, "0")}-${String((n % 31) + 1).padStart(2, "0")}`;
}

export function estFerie(jour: string): boolean {
  if (/-(01-01|05-01|05-08|07-14|08-15|11-01|11-11|12-25)$/.test(jour)) return true;
  const p = paques(Number(jour.slice(0, 4)));
  return [1, 39, 50].some((n) => plusJours(p, n) === jour);
}
/** Not holidays, but nights when many places change their hours. */
export const estVeille = (jour: string): boolean => /-12-(24|31)$/.test(jour);

/**
 * How long a check of the hours is trusted, in days.
 *
 * Measured on 25 December 2026 on the 48 places whose hours stand both on OpenStreetMap and on their own site. The evening
 * was off by more than half an hour, at least once in the week, for 7 of the 20 checked within a year, 7 of the 13 checked
 * before that, and 11 of the 15 nobody ever marked as checked. Within the year, six months or twelve made no difference.
 */
export const VALIDITE = 365;

/** Hours read on the place's own site, or checked by a contributor, less than a year ago. Only these ever say "open". */
export const fiable = (lieu: Lieu, jour: string): boolean =>
  !!lieu.plages && lieu.horairesDate === "controle" && !!lieu.horairesDu && Date.parse(jour) - Date.parse(lieu.horairesDu) <= VALIDITE * 86_400_000;

interface Ouverture {
  de: number;
  a: number;
  /** Hours of an ordinary week on a public holiday the source says nothing about: not to be relied on. */
  usuel: boolean;
}

/** Openings from the week before `jour` to the week after, in minutes from its midnight, joined when they touch. */
function ouvertures(plages: readonly Plage[], ferie: readonly Plage[] | undefined, jour: string): Ouverture[] {
  const brut: Ouverture[] = [];
  for (let n = -7; n <= 7; n++) {
    const date = plusJours(jour, n), base = n * JOUR;
    const chome = estFerie(date);
    if (ferie && chome) {
      for (const [a, b] of ferie) brut.push({ de: base + a, a: base + b, usuel: false });
      continue;
    }
    const lundi = jourSemaine(date) * JOUR;
    for (const [a, b] of plages) {
      // Round the clock is written as one opening of a week: each day takes its share.
      if (b - a >= SEMAINE) brut.push({ de: base, a: base + JOUR, usuel: chome });
      else if (a >= lundi && a < lundi + JOUR) brut.push({ de: base + a - lundi, a: base + b - lundi, usuel: chome });
    }
  }
  brut.sort((x, y) => x.de - y.de);
  const joints: Ouverture[] = [];
  for (const o of brut) {
    const avant = joints.at(-1);
    // "until 23:59" then "from 00:00" is one opening.
    if (avant && o.de <= avant.a + 1 && avant.usuel === o.usuel) avant.a = Math.max(avant.a, o.a);
    else joints.push({ ...o });
  }
  return joints;
}

const memoire = new WeakMap<Lieu, { jour: string; plages: Ouverture[] }>();
function ouverturesDe(lieu: Lieu, jour: string): Ouverture[] {
  const su = memoire.get(lieu);
  if (su?.jour === jour) return su.plages;
  const plages = ouvertures(lieu.plages ?? [], lieu.ferie, jour);
  memoire.set(lieu, { jour, plages });
  return plages;
}

export type Statut =
  | { etat: "inconnu" }
  /** Hours that nobody checked for a year, or ever. `soir`: what they say of this night; null when they say closed. */
  | { etat: "aconfirmer"; soir: Plage | null }
  /** Checked hours, on a public holiday they say nothing about. `soir`: the same night of an ordinary week. */
  | { etat: "ferie"; soir: Plage | null }
  /** `ferme`: minutes from midnight of the day of the moment; null when it never closes. */
  | { etat: "ouvert"; ferme: number | null }
  /** `ouvre`: null when no opening is known in the week to come. */
  | { etat: "ferme"; ouvre: number | null };

/** The opening of an ordinary week that covers the moment, or else the next one before dawn. */
function habitude(lieu: Lieu, { jour, minute }: Moment): Plage | null {
  const lundi = jourSemaine(jour) * JOUR;
  const nuit = joindre(lieu.plages ?? []).flatMap(([a, b]) => [-SEMAINE, 0, SEMAINE].map((d): Plage => [a + d - lundi, b + d - lundi]));
  return nuit.find(([a, b]) => minute >= a && minute < b) ?? nuit.filter(([a]) => a > minute && a < FIN_NUIT).sort((x, y) => x[0] - y[0])[0] ?? null;
}

export function statut(lieu: Lieu, moment: Moment): Statut {
  const { jour, minute } = moment;
  if (!lieu.plages) return { etat: "inconnu" };
  if (!fiable(lieu, jour)) return { etat: "aconfirmer", soir: habitude(lieu, moment) };
  const plages = ouverturesDe(lieu, jour);
  const ici = plages.find((p) => !p.usuel && minute >= p.de && minute < p.a);
  if (ici) return { etat: "ouvert", ferme: ici.a - minute >= SEMAINE - JOUR ? null : ici.a };
  // The night belongs to the day it starts on: only that day being a holiday puts it in doubt.
  if (lieu.plages.length && !lieu.ferie && (estFerie(jour) || plages.some((p) => p.usuel && minute >= p.de && minute < p.a))) return { etat: "ferie", soir: habitude(lieu, moment) };
  const suivante = plages.find((p) => p.de > minute);
  return { etat: "ferme", ouvre: suivante && !suivante.usuel ? suivante.de : null };
}

export const estOuvert = (lieu: Lieu, moment: Moment): boolean => statut(lieu, moment).etat === "ouvert";
/** We can tell whether it is open at that moment. */
export const seSait = (lieu: Lieu, moment: Moment): boolean => /^(ouvert|ferme)$/.test(statut(lieu, moment).etat);

/** Open at the moment, or opening before dawn: worth keeping in mind for tonight. */
export function cetteNuit(lieu: Lieu, moment: Moment): boolean {
  const s = statut(lieu, moment);
  return s.etat === "ouvert" || (s.etat === "ferme" && s.ouvre !== null && s.ouvre < FIN_NUIT);
}

/** Neither known to be open nor known to be closed. Hours to confirm that say "closed tonight" are not worth a call. */
export function aVerifier(lieu: Lieu, moment: Moment): boolean {
  const s = statut(lieu, moment);
  return s.etat === "inconnu" || ((s.etat === "aconfirmer" || s.etat === "ferie") && s.soir !== null);
}

/** How many places are open at each half hour of the night. */
export const PAS = 30;
export function courbe(lieux: readonly Lieu[], jour: string): { minute: number; ouverts: number }[] {
  const points = [];
  for (let minute = DEBUT_NUIT; minute <= FIN_NUIT; minute += PAS)
    points.push({ minute, ouverts: lieux.reduce((n, l) => n + (estOuvert(l, { jour, minute }) ? 1 : 0), 0) });
  return points;
}

/** A night cut in two at midnight by the source reads as one evening. */
function joindre(plages: readonly Plage[]): Plage[] {
  if (plages.some(([a, b]) => b - a >= SEMAINE)) return [[0, SEMAINE]];
  const joints: Plage[] = [];
  for (const [a, b] of [...plages, ...plages.map(([a, b]): Plage => [a + SEMAINE, b + SEMAINE])].sort((x, y) => x[0] - y[0])) {
    const avant = joints.at(-1);
    if (avant && a <= avant[1] + 1) avant[1] = Math.max(avant[1], b);
    else joints.push([a, b]);
  }
  // The Sunday that runs into Monday counts once, on the Sunday.
  const fin = joints.find(([a, b]) => a < SEMAINE && b > SEMAINE);
  return joints.filter(([a, b]) => a < SEMAINE && !(fin && a === 0 && b <= fin[1] - SEMAINE));
}

/** The ordinary week, day by day, for a place's page. */
export function semaine(lieu: Lieu): Plage[][] {
  const joints = joindre(lieu.plages ?? []);
  if (joints[0]?.[1] - joints[0]?.[0] >= SEMAINE) return Array.from({ length: 7 }, () => [[0, JOUR]]);
  const jours: Plage[][] = Array.from({ length: 7 }, () => []);
  for (const [a, b] of joints) {
    const j = Math.floor(a / JOUR);
    jours[j].push([a - j * JOUR, b - j * JOUR]);
  }
  return jours;
}

/** "0130" ↔ minute 1530 of the night. */
export function lireHeure(texte: string | null): number | null {
  const m = texte?.match(/^([01]\d|2[0-3])([0-5]\d)$/);
  if (!m) return null;
  const minute = Number(m[1]) * 60 + Number(m[2]);
  return minute < AUBE ? minute + JOUR : minute;
}
export const horloge = (minute: number): string => {
  const m = ((minute % JOUR) + JOUR) % JOUR;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

/** Minute of the night of an ISO date with its offset; null when it is another night. */
export function minuteDeNuit(iso: string, jour: string): number | null {
  const m = momentDe(new Date(iso));
  return m.jour === jour ? m.minute : null;
}
