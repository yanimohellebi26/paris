/**
 * Which places of the map belong to a guide of the night, and what their tags say.
 *
 * Kept:
 *  - every named bar, pub, club, karaoke bar and open-air bar (biergarten);
 *  - concert halls and cabarets open to all in the evening. The map files most of them under "theatre" or "arts centre":
 *    one is kept when it is tagged as a music venue, or listed by hand in data/salles.json. The list takes the venues that
 *    Wikidata or the map class as a concert hall, a jazz club or a cabaret, and those whose own programme is made of
 *    evening concerts. Theatres, operas, comedy clubs, dance schools and rooms for hire are not kept.
 *    Two or three night venues filed under "restaurant" are listed there too, on the strength of their programme.
 * Left out: places closed or being built, those with no position in Paris, and venues whose business is sex
 * (data/corrections.json says which, one by one).
 */
import { normaliser, plages, ferie, lisible } from "./horaires.ts";
import { codePostal, quartierDe } from "./zones.ts";
import type { Quartier } from "./zones.ts";
import type { ElementOsm, Lieu, Position, Tags, TypeLieu } from "./types.ts";

export const GENRES = ["cocktails", "bieres", "vins", "jazz", "concert", "cabaret", "karaoke", "danse", "lgbt", "jeux", "peniche", "sport"] as const;

/** Halls filed elsewhere on the map: { "n701428639": "concert", … }. */
export type Salles = Readonly<Record<string, { nom: string; genre: "concert" | "cabaret" | "jazz" | "club"; alias?: readonly string[] }>>;

/** What a person settled, each with its reason. */
export interface Correction {
  readonly nom: string;
  readonly pourquoi: string;
  readonly ecarter?: true;
  readonly type?: TypeLieu;
  readonly genres?: string[];
  readonly horaires?: string | null;
  readonly horairesDu?: string;
  /** Page where a person read them. */
  readonly horairesSource?: string;
  readonly adresse?: string;
  readonly site?: string | null;
  readonly nomJuste?: string;
}

export const idOsm = (e: Pick<ElementOsm, "type" | "id">) => `${e.type[0]}${e.id}`;
const GENRE_OSM: Record<string, string> = { n: "node", w: "way", r: "relation" };
export const urlOsm = (id: string) => `https://www.openstreetmap.org/${GENRE_OSM[id[0]]}/${id.slice(1)}`;

const DESAFFECTE = /^(disused|abandoned|was|demolished|removed|razed|construction|planned|proposed):(amenity|leisure|building|club)$/;
const TYPES: Record<string, TypeLieu> = { bar: "bar", pub: "pub", nightclub: "club", biergarten: "bar", karaoke_box: "bar", music_venue: "concert" };

/** Tagged both as open and as closed: the map says it is active, and the old life is only its history. */
export const estFerme = (t: Tags): boolean =>
  (!t.amenity && !t.leisure && !t.club && Object.keys(t).some((k) => DESAFFECTE.test(k))) ||
  /^(closed|off)\b/i.test(t.opening_hours ?? "") ||
  t.shop === "vacant" ||
  /^(closed|permanently_closed)$/.test(t.operational_status ?? "") ||
  (t.end_date ?? "9999") < new Date().toISOString().slice(0, 10);

export function typeDe(e: ElementOsm, salles: Salles): TypeLieu | null {
  const salle = salles[idOsm(e)];
  if (salle) return salle.genre === "club" ? "club" : "concert";
  if (e.tags.amenity === "nightclub" && /karaok/i.test(e.tags.name ?? "")) return "bar";
  return TYPES[e.tags.amenity ?? ""] ?? null;
}

const oui = (v: string | undefined) => /^(yes|only|primary|welcome|designated|live|served)$/.test(v ?? "");
const MOTS: [string, RegExp][] = [
  ["cocktails", /cocktail|speakeasy|mixolog/i],
  ["bieres", /bi[eè]res? (artisanale|pression)|craft beer|brasseur|micro-?brasserie|brewpub|tap ?room|beer/i],
  ["vins", /\bbar [àa] vins?\b|\bcave [àa] vins?\b|wine bar/i],
  ["jazz", /\bjazz\b/i],
  ["cabaret", /\bcabaret\b/i],
  ["karaoke", /karaok/i],
  ["jeux", /\bbar [àa] jeux\b|board ?game|jeux de soci[ée]t[ée]/i],
  ["peniche", /p[ée]niche/i],
];

export function genresDe(t: Tags): string[] {
  const g = new Set<string>();
  if (oui(t["drink:cocktail"]) || oui(t.cocktails) || /cocktail/.test(`${t.bar} ${t.cuisine}`)) g.add("cocktails");
  if (oui(t.microbrewery) || oui(t["drink:craft_beer"]) || (t.brewery ?? "").split(";").length > 3) g.add("bieres");
  if (/wine/.test(`${t.bar} ${t.cuisine}`)) g.add("vins");
  if (oui(t.live_music) || t.amenity === "music_venue") g.add("concert");
  if (oui(t.karaoke) || t.amenity === "karaoke_box") g.add("karaoke");
  if (oui(t.lgbtq)) g.add("lgbt");
  if (t.amenity === "nightclub" || oui(t.dancing)) g.add("danse");
  if (/^(sports?)$/.test(t.theme ?? "") || /sports? bar/i.test(t.name ?? "")) g.add("sport");
  const texte = `${t.name ?? ""} ${t.description ?? ""}`;
  for (const [genre, re] of MOTS) if (re.test(texte)) g.add(genre);
  return GENRES.filter((x) => g.has(x));
}

const jour = (d: string | undefined) => (/^\d{4}-\d\d-\d\d$/.test(d ?? "") ? d! : /^\d{4}-\d\d$/.test(d ?? "") ? `${d}-01` : undefined);
const plusRecent = (...d: (string | undefined)[]) => d.filter((x): x is string => !!x).sort().at(-1);

export const siteDe = (t: Tags): string | undefined => {
  const brut = (t.website ?? t["contact:website"] ?? t.url)?.split(";")[0].trim();
  if (!brut || /\s/.test(brut)) return undefined;
  const u = /^https?:\/\//i.test(brut) ? brut : `https://${brut}`;
  try {
    const { hostname } = new URL(u);
    // Listings and ticket shops are not the site of the place.
    return /\.[a-z]{2,}$/i.test(hostname) && !/(^|\.)(tripadvisor|yelp|google|goo|ra|shotgun|dice|eventbrite|thefork|lafourchette|privateaser|parisinfo)\./i.test(hostname) ? u : undefined;
  } catch {
    return undefined;
  }
};

/** Street line only: the postcode comes from the position, which does not lie. */
export function rueDe(t: Tags): string | undefined {
  const v = (k: string) => (t[`addr:${k}`] ?? t[`contact:${k}`])?.trim();
  const rue = v("street") ?? v("place");
  return rue ? `${v("housenumber")?.split(";")[0] ?? ""} ${rue}`.trim() : undefined;
}
export const adresseComplete = (rue: string, arrondissement: number) => `${rue}, ${codePostal(arrondissement)} Paris`;

const FAUTEUIL: Record<string, Lieu["fauteuil"]> = { yes: "oui", designated: "oui", limited: "partiel", no: "non" };
const MAX_HAPPY = 90;

const sansVide = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

export interface Contexte {
  readonly quartiers: readonly Quartier[];
  readonly salles: Salles;
  readonly corrections: Readonly<Record<string, Correction>>;
  readonly aujourdhui: string;
}

export type Lecture = { lieu: Lieu } | { ecarte: string };

export function lireLieu(e: ElementOsm, c: Contexte): Lecture | null {
  const id = idOsm(e), t = e.tags, corr = c.corrections[id];
  if (corr?.ecarter) return { ecarte: "relecture" };
  const type = corr?.type ?? typeDe(e, c.salles);
  if (!type || !t.name?.trim()) return null;
  if (estFerme(t)) return { ecarte: "fermé sur la carte" };
  const pos: Position = { lat: e.lat ?? e.center!.lat, lng: e.lon ?? e.center!.lon };
  const q = quartierDe(c.quartiers, pos);
  if (!q) return { ecarte: "hors de Paris" };

  const corrige = corr && "horaires" in corr;
  const osm = corrige ? (corr.horaires ?? null) : normaliser(t.opening_hours);
  const lus = osm && lisible(osm, c.aujourdhui) ? osm : undefined;
  const controleH = jour(t["check_date:opening_hours"]);
  const verifieLe = plusRecent(jour(t.check_date), jour(t["survey:date"]), controleH);
  const controle = corrige ? corr.horairesDu : controleH ?? verifieLe;
  const happy = normaliser(t.happy_hours);
  const rue = corr?.adresse ?? rueDe(t);
  const salle = c.salles[id]?.genre;
  const genres = corr?.genres ?? GENRES.filter((g) => g === salle || (g === "concert" && salle === "jazz") || (g === "danse" && salle === "club") || genresDe(t).includes(g));
  const ph = ferie(lus);
  return {
    lieu: sansVide<Lieu>({
      id,
      nom: corr?.nomJuste ?? t.name.replace(/\s+/g, " ").trim(),
      type,
      genres: genres.length ? genres : undefined,
      lat: Math.round(pos.lat * 1e5) / 1e5,
      lng: Math.round(pos.lng * 1e5) / 1e5,
      adresse: rue && adresseComplete(rue, q.arrondissement),
      arrondissement: q.arrondissement,
      quartier: q.nom,
      horaires: lus,
      horairesDu: lus && (controle ?? e.timestamp?.slice(0, 10)),
      horairesDate: lus ? (controle ? "controle" : "modification") : undefined,
      horairesSource: lus && corrige ? corr.horairesSource : undefined,
      // Readable but shut all this week: closed for the season.
      plages: lus ? (plages(lus, c.aujourdhui) ?? []) : undefined,
      ferie: ph ?? undefined,
      happyHour: happy && happy.length <= MAX_HAPPY ? happy : undefined,
      happyPlages: plages(happy, c.aujourdhui) ?? undefined,
      site: corr && "site" in corr ? (corr.site ?? undefined) : siteDe(t),
      fauteuil: FAUTEUIL[t.wheelchair ?? ""],
      terrasse: t.outdoor_seating === "no" ? false : t.outdoor_seating && t.outdoor_seating !== "no" ? true : undefined,
      verifieLe,
      source: urlOsm(id),
    }),
  };
}
