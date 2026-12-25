/**
 * Is the business behind a place still open, according to the national register (Licence Ouverte)?
 *
 * One question per address: which bars, restaurants and venues are, or were, registered at that number. Then:
 *  - "ouvert": one that is open bears the name or the SIRET of the place;
 *  - "ferme": the one that bears its name or SIRET has closed, and no other open one took over;
 *  - "repris": it has closed, but another business serves at the same number: the place may have a new owner, or a new name;
 *  - "introuvable": the register does not know the name. Common, and says nothing.
 */
import { memeAdresse, ressemblance } from "./commun.ts";
import { lireJson } from "./sources.ts";
import type { Lieu } from "./types.ts";

export interface Etablissement {
  siret: string;
  adresse: string;
  etat_administratif: string;
  date_creation: string | null;
  date_fermeture: string | null;
  nom_commercial: string | null;
  liste_enseignes: string[] | null;
  nom_complet: string;
}

export interface Etat {
  le: string;
  etat: "ouvert" | "ferme" | "repris" | "introuvable";
  siret?: string;
  fermeture?: string;
}

/** Bars, restaurants, hotels, shows, venues, clubs. */
const ACTIVITES = "56.30Z,56.10A,56.10B,56.10C,55.10Z,90.01Z,90.02Z,90.04Z,93.29Z,93.21Z";

export async function etablissements(adresse: string): Promise<Etablissement[]> {
  const [, rue, cp] = adresse.match(/^(.*), (75\d{3}) Paris$/) ?? [];
  const u = `https://recherche-entreprises.api.gouv.fr/search?${new URLSearchParams({ q: rue, code_postal: cp, activite_principale: ACTIVITES, per_page: "25", limite_matching_etablissements: "20" })}`;
  const { results } = await lireJson<{ results: { nom_complet: string; matching_etablissements: Etablissement[] }[] }>(u, undefined, 20_000);
  return results.flatMap((e) => e.matching_etablissements.map((m) => ({ ...m, nom_complet: e.nom_complet }))).filter((m) => memeAdresse(adresse, m.adresse));
}

export function etatDe(nom: string, siret: string | undefined, tous: readonly Etablissement[], le: string): Etat {
  const memes = tous.filter((e) => e.siret === siret || [e.nom_complet, e.nom_commercial ?? "", ...(e.liste_enseignes ?? [])].some((n) => ressemblance(nom, n) > 0.6));
  const ouvert = memes.find((e) => e.etat_administratif === "A");
  if (ouvert) return { le, etat: "ouvert", siret: ouvert.siret };
  const ferme = [...memes].sort((a, b) => (b.date_fermeture ?? "").localeCompare(a.date_fermeture ?? ""))[0];
  if (!ferme) return { le, etat: "introuvable" };
  return { le, etat: tous.some((e) => e.etat_administratif === "A") ? "repris" : "ferme", siret: ferme.siret, ...(ferme.date_fermeture && { fermeture: ferme.date_fermeture }) };
}

/** Those asked longest ago first, a quarter each week: every place is asked once a month. */
export function aDemander(lieux: readonly Lieu[], vus: Readonly<Record<string, { le: string } | undefined>>, concerne = (x: Lieu) => !!x.adresse && !x.adresseApprochee && /^\d/.test(x.adresse)): Lieu[] {
  const l = lieux.filter(concerne);
  const nouveaux = l.filter((x) => !vus[x.id]).length;
  return l.sort((a, b) => (vus[a.id]?.le ?? "").localeCompare(vus[b.id]?.le ?? "") || a.id.localeCompare(b.id)).slice(0, Math.max(nouveaux, Math.ceil(l.length / 4)));
}

const AN = 365 * 86_400_000;
/**
 * What the register closes leaves the guide, unless someone saw the place since. An old closure says nothing of the place
 * mapped there today. When another business took over the number, any edit of the place on the map after the closure is
 * enough to keep it: the owner may have changed and not the name. With no trace since, the name on the map is the old one.
 */
export function fermeAuRegistre(l: Lieu, e: Etat | undefined, modifieLe = ""): boolean {
  if (!e?.fermeture || (e.etat !== "ferme" && e.etat !== "repris") || (l.verifieLe ?? "") > e.fermeture) return false;
  const age = Date.parse(e.le) - Date.parse(e.fermeture);
  return e.etat === "ferme" ? age < 5 * AN : age < 3 * AN && modifieLe < e.fermeture;
}
