/**
 * What a place says of itself on its own site: is the link still good, and which hours does it publish for machines
 * (schema.org)? Only the home page the map gives is read, once a month, when robots.txt allows it.
 *
 * The hours of the site replace those of the map when the page gives one address and it is the one of the place: over
 * 27 places compared by hand on 25 December 2026, more than half of the map's hours had changed since.
 */
import { memeAdresse, sansAccent } from "./commun.ts";
import { ferie, lisible, normaliser, plages } from "./horaires.ts";
import { USER_AGENT } from "./sources.ts";
import type { Lieu } from "./types.ts";

export interface EtatSite {
  le: string;
  /** "mort": no such domain, or no such page. "detourne": the domain now sells something else. "refus": robots.txt says no. */
  etat: "vivant" | "mort" | "detourne" | "refus" | "muet";
  url: string;
  horaires?: string;
}

const JOURS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const COURTS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
type Noeud = Record<string, unknown>;
const liste = (x: unknown): unknown[] => (Array.isArray(x) ? x : x == null ? [] : [x]);
const texte = (x: unknown) => (typeof x === "string" ? x : "");

/** Does robots.txt let everybody read this path? The longest rule wins, and "Allow" wins a tie. */
export function autorise(robots: string, chemin: string): boolean {
  let pourTous = false, enTete = false;
  const regles: { oui: boolean; motif: string }[] = [];
  for (const ligne of robots.split(/\r?\n/)) {
    const [, champ, valeur] = ligne.replace(/#.*/, "").match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/) ?? [];
    if (!champ) continue;
    if (/^user-agent$/i.test(champ)) {
      pourTous = (enTete && pourTous) || valeur === "*";
      enTete = true;
    } else {
      enTete = false;
      if (pourTous && valeur && /^(dis)?allow$/i.test(champ)) regles.push({ oui: /^allow$/i.test(champ), motif: valeur });
    }
  }
  const convient = (m: string) => new RegExp(`^${m.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$")}`).test(chemin);
  const [r] = regles.filter((x) => convient(x.motif)).sort((a, b) => b.motif.length - a.motif.length || Number(b.oui) - Number(a.oui));
  return r?.oui ?? true;
}

function* noeuds(x: unknown): Generator<Noeud> {
  if (Array.isArray(x)) for (const y of x) yield* noeuds(y);
  else if (x && typeof x === "object") {
    yield x as Noeud;
    for (const y of Object.values(x)) yield* noeuds(y);
  }
}

const heure = (x: unknown) => texte(x).match(/^(?:T)?(\d{1,2}):(\d{2})/)?.slice(1, 3).join(":").padStart(5, "0");

function deSpecifications(l: readonly unknown[]): string | null {
  const parJour = COURTS.map(() => [] as string[]);
  for (const s of l as Noeud[]) {
    // A special day, a season: not the ordinary week.
    if (s.validFrom || s.validThrough) continue;
    const de = heure(s.opens), a = heure(s.closes);
    if (!de || !a) continue;
    // 00:00 to 00:00 is how many tools write "closed", and some "all day".
    if (de === a) continue;
    for (const d of liste(s.dayOfWeek)) {
      const j = JOURS.findIndex((n) => texte(d).endsWith(n) || texte((d as Noeud)?.["@id"]).endsWith(n) || texte((d as Noeud)?.name) === n);
      if (j >= 0) parJour[j].push(`${de}-${/^(00:00|23:59)$/.test(a) ? "24:00" : a}`);
    }
  }
  return parJour.flatMap((h, j) => (h.length ? [`${COURTS[j]} ${[...new Set(h)].sort().join(",")}`] : [])).join("; ") || null;
}

/** The hours the page gives for this address, or null when it gives none, several, or those of another address. */
export function horairesPublies(html: string, adresse: string, aujourdhui: string): string | null {
  const [, rue, cp] = adresse.match(/^(.*), (75\d{3}) Paris$/) ?? [];
  if (!rue) return null;
  const trouves = new Set<string>();
  for (const [, json] of html.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let d: unknown;
    try {
      d = JSON.parse(json);
    } catch {
      continue;
    }
    for (const n of noeuds(d)) {
      const ici = liste(n.address).some((a) => {
        const p = a as Noeud;
        const ligne = typeof a === "string" ? a : texte(p.streetAddress);
        return memeAdresse(rue, ligne) && (typeof a === "string" ? a.includes(cp) : texte(String(p.postalCode ?? "")).trim() === cp);
      });
      if (!ici) continue;
      const t = deSpecifications(liste(n.openingHoursSpecification)) ?? normaliser(liste(n.openingHours).map(texte).join("; ").replace(/[–—]/g, "-").replace(/-00:00/g, "-24:00"));
      if (t) trouves.add(t);
    }
  }
  const [t] = trouves;
  return trouves.size === 1 && lisible(t, aujourdhui) ? t : null;
}

const AUTRE_COMMERCE = /\b(casinos?|paris sportifs?|betting|slots?|poker|viagra|escort|domaine? (name )?(is )?(for sale|a vendre|expire)|this domain|nom de domaine|parked|judi|togel|situs)\b/;
/** The title of the page speaks of a trade that is not the one of the place. */
export function detourne(html: string, nom: string): boolean {
  const titre = sansAccent(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").toLowerCase();
  const mot = titre.match(AUTRE_COMMERCE)?.[0];
  return !!mot && !sansAccent(nom).toLowerCase().includes(mot);
}

async function demander(url: string): Promise<{ statut: number; corps: string; code?: string }> {
  try {
    const r = await fetch(url, { headers: { "User-Agent": USER_AGENT, "Accept-Language": "fr" }, signal: AbortSignal.timeout(15_000) });
    return { statut: r.status, corps: (await r.text()).slice(0, 3_000_000) };
  } catch (e) {
    return { statut: 0, corps: "", code: String((e as { cause?: { code?: string } }).cause?.code ?? "") };
  }
}

export async function lireSite(l: Lieu, aujourdhui: string): Promise<EtatSite> {
  const url = l.site!, u = new URL(url), base = { le: aujourdhui, url };
  const robots = await demander(`${u.origin}/robots.txt`);
  if (robots.code === "ENOTFOUND") return { ...base, etat: "mort" };
  if (robots.statut === 200 && !/<html/i.test(robots.corps) && !autorise(robots.corps, u.pathname + u.search)) return { ...base, etat: "refus" };
  const page = await demander(url);
  if (page.code === "ENOTFOUND" || page.statut === 404 || page.statut === 410) return { ...base, etat: "mort" };
  if (page.statut !== 200) return { ...base, etat: "muet" };
  if (detourne(page.corps, l.nom)) return { ...base, etat: "detourne" };
  const horaires = l.adresse && !l.adresseApprochee ? horairesPublies(page.corps, l.adresse, aujourdhui) : null;
  return { ...base, etat: "vivant", ...(horaires && { horaires }) };
}

const duree = (p: readonly (readonly [number, number])[]) => p.reduce((n, [a, b]) => n + b - a, 0);
/**
 * Hours typed for machines can be wrong without anyone noticing: afternoon hours written as morning ones, booking slots,
 * the default week of a site builder. Those that open between 2 and 6 in the morning are refused, and so are those that
 * differ by more than 40 % in length from what a contributor wrote on the map less than a year ago.
 */
export function croyable(site: readonly (readonly [number, number])[], l: Lieu, aujourdhui: string): boolean {
  if (site.some(([a]) => a % 1440 >= 120 && a % 1440 < 360)) return false;
  const recent = l.plages?.length && l.horairesDu && Date.parse(aujourdhui) - Date.parse(l.horairesDu) < 365 * 86_400_000;
  return !recent || Math.abs(duree(site) - duree(l.plages!)) <= 0.4 * duree(l.plages!);
}

/** Drops a link that leads nowhere, or elsewhere; takes the hours of the site, unless a person settled them or saw them since. */
export function appliquerSite(l: Lieu, e: EtatSite | undefined, aujourdhui: string): void {
  if (!e || e.url !== l.site) return;
  if (e.etat === "mort" || e.etat === "detourne") delete l.site;
  if (!e.horaires || l.horairesSource || (l.horairesDate === "controle" && l.horairesDu! > e.le)) return;
  const p = plages(e.horaires, aujourdhui) ?? [];
  if (!croyable(p, l, aujourdhui)) return;
  const ph = ferie(e.horaires);
  Object.assign(l, { horaires: e.horaires, horairesDu: e.le, horairesDate: "controle", horairesSource: e.url, plages: p });
  delete l.ferie;
  if (ph) l.ferie = ph;
}
