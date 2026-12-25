/**
 * Evening and night outings, out of everything the City of Paris announces.
 *
 * Kind, from the tags of the record:
 *  - soiree: "Nuit" (clubs, parties, New Year's Eve), but for the nights of reading, of museums and the visits;
 *  - concert: "Concert";
 *  - danse: "Danse", when people dance (ball, milonga, salsa, club) as well as when they watch;
 *  - spectacle: "Théâtre", "Humour", "Spectacle musical", "Cirque".
 * Time, in Paris:
 *  - soiree, concert, danse: starts from 19:00 to 04:59, or starts from 17:00 and lasts until 22:00 or later;
 *  - spectacle: late only, starts from 21:00 to 04:59, or ends at 23:00 or later.
 * Left out: what is for children, lessons, workshops, talks, readings, visits, religious services; what a conservatoire, a
 * town hall, a hospital, a library or a community centre stages for its pupils and neighbours; a date whose time is not
 * given, or cannot be told ("Saturday 26 December", starting on the 26th at 00:00: Friday night or Saturday night?);
 * anything outside Paris.
 */
import { memeAdresse, metres, sansAccent, trouver } from "./commun.ts";
import { codePostal, quartierDe } from "./zones.ts";
import type { Quartier } from "./zones.ts";
import type { GenreSortie, Lieu, Sortie } from "./types.ts";

export interface Fiche {
  id: string;
  url: string;
  title: string;
  lead_text: string | null;
  occurrences: string | null;
  date_description: string | null;
  address_name: string | null;
  address_street: string | null;
  address_zipcode: string | null;
  lat_lon: { lat: number; lon: number } | null;
  locations?: unknown[] | null;
  contact_url: string | null;
  price_type: string | null;
  price_detail: string | null;
  access_link: string | null;
  audience: string | null;
  qfap_tags: string | null;
}

export interface Seance {
  /** Wall clock, "2027-02-11T20:30". */
  debut: string;
  fin: string | null;
}

const enMinutes = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
const lendemain = (jour: string) => new Date(Date.parse(`${jour}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/**
 * "2027-01-30T23:00:00+02:00_2027-01-30T01:30:00+02:00".
 * Two traps of this source. The offset is always +02:00, even in winter, while the hours are those of the clock: the text of
 * the record says the same hours. And a night that ends after midnight keeps the date of the evening: the end is on the next day.
 */
export function lireSeances(occurrences: string | null): Seance[] {
  return (occurrences ?? "").split(";").flatMap((o): Seance[] => {
    const [a, b] = o.trim().split("_").map((x) => x?.match(/^(\d{4}-\d\d-\d\d)T(\d\d:\d\d)/));
    // From 00:00 to 00:00: the organiser gave a day and no time.
    if (!a || (a[2] === "00:00" && (!b || b[2] === "00:00" || b[2] === "23:59"))) return [];
    const debut = `${a[1]}T${a[2]}`;
    if (!b || b[2] === a[2]) return [{ debut, fin: null }];
    const jour = b[1] === a[1] && b[2] < a[2] ? lendemain(a[1]) : b[1];
    return [{ debut, fin: `${jour}T${b[2]}` }];
  });
}

/** "2027-02-11T20:30" on the clocks of Paris → "2027-02-11T20:30:00+01:00". */
export function heureDeParis(mur: string): string {
  const decalage = (instant: number) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(instant).map((x) => [x.type, x.value]));
    return (Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`) - instant) / 3_600_000;
  };
  const naif = Date.parse(`${mur}:00Z`);
  const h = decalage(naif - 3_600_000 * decalage(naif));
  return `${mur}:00+0${h}:00`;
}

const mots = (tags: string | null) => (tags ?? "").split(";");
const PAS_UNE_SORTIE = /\b(cours|stages?|ateliers?|initiations?|masterclass(es)?|formations?|conferences?|tables? rondes?|debats?|rencontres? (avec|litteraire)|dedicaces?|lectures?|nuits? (de la|de) lecture|nuits de la lecture|visites?|balade|promenade|auditions?|eleves|classes? (de|d)|portes ouvertes|vernissage|exposition|projection|messe|vepres|office|veillee contes|contes|brocante|vide-grenier|appel a|inscriptions?|petite enfance|bebes?|tout-petits|jeune public|spectacle enfants?|gouter|offline club|proces fictif)\b/;
const ENFANTS = /\b(enfants?|jeunes? public|bebes?|tout-petits)\b/;

/** What a record is, or null when it is not an outing of the evening. */
export function genreDe(f: Pick<Fiche, "title" | "qfap_tags" | "address_name" | "audience">): GenreSortie | null {
  const t = mots(f.qfap_tags), titre = sansAccent(f.title);
  if (t.includes("Enfants") || /^(public )?enfants?\b/.test(sansAccent(f.audience)) || ENFANTS.test(titre)) return null;
  const soiree = /\b(soirees? dansantes?|party|bal|milonga|dj set)\b/.test(titre);
  if (PAS_UNE_SORTIE.test(titre) && !soiree) return null;
  if (t.some((x) => /^(Atelier|Conférence|Senior)$/.test(x)) && !soiree) return null;
  if (/\b(bibliotheque|mediatheque|ecole|conservatoire|mairie|hopital|mpaa|centre paris anim|patronage)\b/.test(sansAccent(f.address_name))) return null;
  if (t.includes("Nuit")) return t.some((x) => /^(Expo|Littérature)$/.test(x)) ? null : "soiree";
  if (t.includes("Concert")) return "concert";
  if (t.includes("Danse")) return "danse";
  return t.some((x) => /^(Théâtre|Humour|Spectacle musical|Cirque)$/.test(x)) ? "spectacle" : null;
}

const nuit = (min: number, de: number) => min >= de || min < 5 * 60;

export function estLeSoir(genre: GenreSortie, { debut, fin }: Seance): boolean {
  const d = enMinutes(debut.slice(11));
  // Several days in one go is an opening period, not a night.
  if (fin && Date.parse(`${fin}:00Z`) - Date.parse(`${debut}:00Z`) > 14 * 3_600_000) return false;
  const finMin = fin ? enMinutes(fin.slice(11)) + (fin.slice(0, 10) > debut.slice(0, 10) ? 1440 : 0) : null;
  if (genre === "spectacle") return nuit(d, 21 * 60) || (d >= 17 * 60 && finMin !== null && finMin >= 23 * 60);
  return nuit(d, 19 * 60) || (d >= 17 * 60 && finMin !== null && finMin >= 22 * 60);
}

const MOIS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"];
/** The title names the day, and the date says that same day just after midnight: the night before, or the one after? */
export function nuitAmbigue(titre: string, { debut }: Seance): boolean {
  const [, m, j] = debut.slice(0, 10).split("-").map(Number);
  return enMinutes(debut.slice(11)) < 5 * 60 && new RegExp(`\\b0?${j}(er)? ${MOIS[m - 1]}\\b`).test(sansAccent(titre));
}

const COURANTS = /^(concer|specta|soiree|paris|egalit|eglise|theatr|festiv)/;
const motsForts = (titre: string) => sansAccent(titre).split(/[^a-z0-9]+/).filter((x) => x.length >= 5 && !COURANTS.test(x)).map((x) => x.slice(0, 6));
/** The same night announced twice, by the venue and by the organiser: same start, same door, and a strong word in common. */
export function memeSortie(a: Sortie, b: Sortie): boolean {
  if (a.debut !== b.debut) return false;
  const meme = a.lat !== undefined && b.lat !== undefined ? metres({ lat: a.lat, lng: a.lng! }, { lat: b.lat, lng: b.lng! }) < 60 : !!a.lieu && sansAccent(a.lieu) === sansAccent(b.lieu);
  if (!meme) return false;
  const y = motsForts(b.titre);
  return sansAccent(a.titre) === sansAccent(b.titre) || motsForts(a.titre).some((m) => y.includes(m));
}

const ENTITES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", euro: "€", eacute: "é", egrave: "è", agrave: "à", rsquo: "’" };
export const texte = (html: string | null | undefined) =>
  (html ?? "").replace(/<[^>]*>/g, " ").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&(\w+);/g, (m, n) => ENTITES[n] ?? m).replace(/\s+/g, " ").trim();

export function prixDe(f: Pick<Fiche, "price_type" | "price_detail">): { gratuit: boolean; prix?: string } {
  const lu = texte(f.price_detail).replace(/\s*\b(EUR(OS?)?|euros?)\b/gi, " €").replace(/[｜|]/g, " : ").replace(/\s+/g, " ").replace(/\.$/, "");
  // Many organisers write booking advice there: without a figure it is not a price.
  const detail = /\d/.test(lu) || /prix libre|libre participation|au chapeau/i.test(lu) ? lu : "";
  if (f.price_type === "gratuit") return { gratuit: true, prix: "Gratuit" };
  const court = detail.length <= 80 ? detail : `${detail.slice(0, 79).replace(/\s+\S*$/, "")}…`;
  if (f.price_type === "gratuit sous condition") return { gratuit: false, prix: court || "Gratuit sous condition" };
  return { gratuit: false, ...(court && { prix: court }) };
}

/** No link to a site the guide does not deal with. */
const INTERDITS = /(^|\.)(eventbrite|shotgun|dice|meetup|ra|residentadvisor|tripadvisor|yelp|google|facebook)\.\w+(\.\w+)?$/i;
const lienPropre = (u: string | null) => {
  try {
    const l = new URL(u ?? "");
    return /^https?:$/.test(l.protocol) && !INTERDITS.test(l.hostname) ? l.href : undefined;
  } catch {
    return undefined;
  }
};

const plus = (jour: string, n: number) => new Date(Date.parse(`${jour}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
/** Days kept ahead: the collection runs every week, and nobody plans a night three months early. */
export const HORIZON = 60;

export interface ContexteAgenda {
  readonly quartiers: readonly Quartier[];
  readonly lieux: readonly Lieu[];
  /** Other names the organisers give to a venue: { "Le Gore": "w63224605" }. */
  readonly alias?: Readonly<Record<string, string>>;
  readonly aujourdhui: string;
}

export function lireSorties(fiches: readonly Fiche[], c: ContexteAgenda): Sortie[] {
  const [de, a] = [plus(c.aujourdhui, -1), plus(c.aujourdhui, HORIZON)];
  const sorties = fiches.flatMap((f) => {
    const genre = genreDe(f);
    if (!genre || !/^75/.test(f.address_zipcode ?? "")) return [];
    // Yesterday's night may still be on, no more.
    const seances = lireSeances(f.occurrences).filter((s) => {
      const j = s.debut.slice(0, 10);
      return j <= a && (j > de || (j === de && !!s.fin && s.fin.slice(0, 10) >= c.aujourdhui)) && estLeSoir(genre, s) && !nuitAmbigue(f.title, s);
    });
    if (!seances.length) return [];
    const pos = f.lat_lon && { lat: f.lat_lon.lat, lng: f.lat_lon.lon };
    const q = pos && quartierDe(c.quartiers, pos);
    const nom = texte(f.address_name) || undefined;
    const connu = nom && c.alias?.[nom];
    const lieu = connu ? c.lieux.find((l) => l.id === connu) : nom && q ? (trouver(nom, pos, c.lieux) ?? c.lieux.find((l) => sansAccent(l.nom) === sansAccent(nom) && memeAdresse(l.adresse, f.address_street))) : undefined;
    const rue = texte(f.address_street);
    const billets = lienPropre(f.access_link) ?? lienPropre(f.contact_url);
    return seances.map(({ debut, fin }): Sortie => ({
      id: `${f.id}-${debut.slice(2).replace(/\D/g, "")}`,
      titre: texte(f.title),
      genre,
      debut: heureDeParis(debut),
      ...(fin && { fin: heureDeParis(fin) }),
      ...(nom && { lieu: nom }),
      ...(lieu && { lieuId: lieu.id }),
      ...(rue && { adresse: `${rue}, ${q ? codePostal(q.arrondissement) : f.address_zipcode} Paris` }),
      ...(q && { arrondissement: q.arrondissement, lat: Math.round(pos!.lat * 1e5) / 1e5, lng: Math.round(pos!.lng * 1e5) / 1e5 }),
      ...prixDe(f),
      lien: f.url,
      ...(billets && { billets }),
      source: "Que faire à Paris",
    }));
  });
  sorties.sort((x, y) => Date.parse(x.debut) - Date.parse(y.debut) || x.id.localeCompare(y.id));
  const gardees: Sortie[] = [];
  for (const s of sorties) {
    let i = gardees.length - 1;
    while (i >= 0 && gardees[i].debut === s.debut && !memeSortie(gardees[i], s)) i--;
    if (i < 0 || gardees[i].debut !== s.debut) gardees.push(s);
  }
  return gardees;
}
