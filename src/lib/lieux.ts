/** Search, distances and order. Nothing here depends on the page. */
import { estOuvert, seSait, statut, type Moment } from "./nuit";
import type { Lieu } from "./types";

export interface Position {
  lat: number;
  lng: number;
}

export function metres(a: Position, b: Position): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 12_742_000 * Math.asin(Math.sqrt(h));
}

/** The names people use to go out, which are not those of the 80 official neighbourhoods. */
export interface Zone extends Position {
  id: string;
  nom: string;
  rayon: number;
  aussi?: string;
}
export const ZONES: readonly Zone[] = [
  { id: "pigalle", nom: "Pigalle", lat: 48.8815, lng: 2.3372, rayon: 550, aussi: "sopi blanche" },
  { id: "oberkampf", nom: "Oberkampf", lat: 48.8658, lng: 2.3772, rayon: 600, aussi: "parmentier menilmontant" },
  { id: "bastille", nom: "Bastille", lat: 48.8531, lng: 2.3728, rayon: 550, aussi: "rue de lappe roquette" },
  { id: "canal", nom: "Canal Saint-Martin", lat: 48.8716, lng: 2.3655, rayon: 600, aussi: "republique jaures" },
  { id: "latin", nom: "Quartier latin", lat: 48.8486, lng: 2.3466, rayon: 750, aussi: "mouffetard huchette saint-michel" },
  { id: "marais", nom: "Marais", lat: 48.8587, lng: 2.3577, rayon: 600, aussi: "saint-paul hotel de ville" },
  { id: "halles", nom: "Châtelet, Les Halles", lat: 48.8616, lng: 2.3469, rayon: 550, aussi: "montorgueil etienne marcel" },
  { id: "belleville", nom: "Belleville", lat: 48.8719, lng: 2.38, rayon: 550, aussi: "couronnes" },
  { id: "montmartre", nom: "Montmartre", lat: 48.8866, lng: 2.3385, rayon: 550, aussi: "abbesses lamarck" },
  { id: "boulevards", nom: "Grands Boulevards", lat: 48.8717, lng: 2.3437, rayon: 550, aussi: "bonne nouvelle poissonniere" },
  { id: "odeon", nom: "Odéon, Saint-Germain", lat: 48.8527, lng: 2.3369, rayon: 500, aussi: "mabillon princesse" },
  { id: "butte", nom: "Butte-aux-Cailles", lat: 48.8275, lng: 2.3505, rayon: 500, aussi: "place d'italie" },
];

/** The nearest of these names: each place belongs to one at most, so that nothing is counted twice. */
const zones = new WeakMap<Lieu, Zone | null>();
export function zoneDe(lieu: Lieu): Zone | null {
  const su = zones.get(lieu);
  if (su !== undefined) return su;
  let pres: Zone | null = null;
  let note = 1;
  for (const z of ZONES) {
    const n = metres(lieu, z) / z.rayon;
    if (n < note) [pres, note] = [z, n];
  }
  zones.set(lieu, pres);
  return pres;
}
/** What people call the area, or the official neighbourhood when no such name is close. */
export const coin = (lieu: Lieu): string => zoneDe(lieu)?.nom ?? lieu.quartier.replace(/-/g, "\u2011");
export const dansZone = (l: Lieu, z: Zone) => zoneDe(l) === z;

/** Has a photo of its own, not one of the street next door. */
export const saPhoto = (l: Lieu) => l.photo?.sujet === "lieu";

export const sansAccent = (s: string): string =>
  s.normalize("NFD").replace(/\p{M}/gu, "").replace(/œ/gi, "oe").replace(/[’'-]/g, " ").toLowerCase().trim();

export function chercher(lieux: readonly Lieu[], texte: string): Lieu[] {
  const mots = sansAccent(texte).split(/\s+/).filter(Boolean);
  if (!mots.length) return [...lieux];
  return lieux.filter((l) => {
    const foin = sansAccent(`${l.nom} ${l.adresse ?? ""} ${l.quartier}`);
    return mots.every((m) => foin.includes(m));
  });
}

/** "pigalle", "11e", "75011": a part of town rather than a place. */
export type Endroit = { zone: Zone } | { arrondissement: number };
export function endroits(texte: string): Endroit[] {
  const t = sansAccent(texte);
  if (t.length < 2) return [];
  const a = t.match(/^(?:750)?(\d{1,2}) ?(?:er|e|eme|th|st|nd|rd)?$/);
  if (a && Number(a[1]) >= 1 && Number(a[1]) <= 20) return [{ arrondissement: Number(a[1]) }];
  return ZONES.filter((z) => ` ${sansAccent(`${z.nom} ${z.aussi ?? ""}`)}`.includes(` ${t}`)).map((zone) => ({ zone }));
}

export interface Filtres {
  danser: boolean;
  concerts: boolean;
  pubs: boolean;
  terrasse: boolean;
  happy: boolean;
}
export const danse = (l: Lieu) => l.type === "club" || !!l.genres?.includes("danse");
export const musiqueVivante = (l: Lieu) => l.type === "concert" || !!l.genres?.some((g) => g === "concert" || g === "jazz" || g === "cabaret");

/** A happy hour is announced. Its hours come from the map and were not checked: they are never said to be going on. */
export const annonceHappyHour = (l: Lieu) => l.happyHour ?? l.releve?.happyHour;

export const garde = (l: Lieu, f: Filtres): boolean =>
  (!f.danser || danse(l)) && (!f.concerts || musiqueVivante(l)) && (!f.pubs || l.type === "pub" || !!l.genres?.includes("bieres")) && (!f.terrasse || l.terrasse === true) && (!f.happy || !!annonceHappyHour(l));

const fermeture = (l: Lieu, m: Moment) => {
  const s = statut(l, m);
  return s.etat === "ouvert" ? (s.ferme ?? Infinity) : -1;
};
export const parDistance = <T extends Position>(liste: readonly T[], de: Position): T[] => [...liste].sort((a, b) => metres(a, de) - metres(b, de));
export const parFermeture = (liste: readonly Lieu[], m: Moment): Lieu[] => [...liste].sort((a, b) => fermeture(b, m) - fermeture(a, m));

/** Bar, pub, club, live music, cocktails…: what makes two places of a list feel the same. */
const famille = (l: Lieu): string =>
  danse(l) ? "danse" : musiqueVivante(l) ? "musique" : l.type === "pub" || l.genres?.includes("bieres") ? "bieres" : (l.genres?.[0] ?? "bar");

/** A number that depends on the place and the day only. */
function tirage(l: Lieu, jour: string): number {
  let n = 2166136261;
  for (const c of l.id + jour) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  // Two days in a row differ by one letter: without this last stir, the order would hardly change.
  n = Math.imul(n ^ (n >>> 15), 2246822507);
  n = Math.imul(n ^ (n >>> 13), 3266489909);
  return (n ^ (n >>> 16)) >>> 0;
}

/** Photos of places that hold up in large, looked at one by one: well lit, no car in front. Reviewed when the photos change. */
const GRANDES = new Set(["n326238821", "n416560238", "n635864714", "n1793527747", "n3980462159", "w618752756"]);
export const enGrand = (l: Lieu): boolean => saPhoto(l) && GRANDES.has(l.id);

/**
 * The few places put forward. The rule: one whose photo can be shown in large opens the list, those that have their own photo come next, then those whose own site gives the hours;
 * never two from the same area, never more than two of a kind; and equals take turns, a new draw each evening.
 */
export function selection(candidats: readonly Lieu[], jour: string, n: number): Lieu[] {
  const note = (l: Lieu) => (saPhoto(l) ? 2 : l.horairesSource ? 1 : 0);
  const rang = new Map(candidats.map((l) => [l, tirage(l, jour)]));
  const coins = new Set<string>();
  const familles = new Map<string, number>();
  const choix: Lieu[] = [];
  const tries = [...candidats].sort((a, b) => note(b) - note(a) || rang.get(a)! - rang.get(b)!);
  const une = tries.find(enGrand);
  for (const l of une ? [une, ...tries.filter((x) => x !== une)] : tries) {
    const c = coin(l), f = famille(l), deja = familles.get(f) ?? 0;
    // Most places are plain bars: they may be three.
    if (coins.has(c) || deja >= (f === "bar" ? 3 : 2)) continue;
    coins.add(c);
    familles.set(f, deja + 1);
    choix.push(l);
    if (choix.length === n) break;
  }
  return choix;
}

/** Places worth leaving for now: open for another hour at least. "Round the clock" is too often a mistake of the source. */
export const quiVaut = (lieux: readonly Lieu[], moment: Moment): Lieu[] =>
  lieux.filter((l) => {
    const f = fermeture(l, moment);
    return f !== Infinity && f >= moment.minute + 60;
  });

/** What to put forward on a night when nobody says whether they open: the ordinary week has them open at that hour. */
export const ouvertsDHabitude = (lieux: readonly Lieu[], moment: Moment): Lieu[] =>
  lieux.filter((l) => {
    const s = statut(l, moment);
    return s.etat === "ferie" && !!s.soir && s.soir[0] <= moment.minute && s.soir[1] >= moment.minute + 60;
  });

export const comptes = (lieux: readonly Lieu[], moment: Moment) => ({
  ouverts: lieux.filter((l) => estOuvert(l, moment)).length,
  sus: lieux.filter((l) => seSait(l, moment)).length,
});

/** For the address of a place: "Café Chéri(e)" → "cafe-cheri-e". Only the number before it counts. */
export const limace = (nom: string): string => sansAccent(nom).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "lieu";
