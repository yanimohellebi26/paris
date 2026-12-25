/** Names, distances and addresses: what tells that two records speak of the same place. */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Position } from "./types.ts";

export const RACINE = fileURLToPath(new URL("../../", import.meta.url));
export const lire = <T>(chemin: string, defaut?: T): T =>
  defaut !== undefined && !existsSync(RACINE + chemin) ? defaut : (JSON.parse(readFileSync(RACINE + chemin, "utf8")) as T);
export const ecrire = (chemin: string, donnees: unknown) => writeFileSync(RACINE + chemin, JSON.stringify(donnees, null, 1) + "\n");

/** One record per line: light to download, and a weekly diff a person can read. */
export const parLigne = (liste: readonly unknown[]) => `[\n${liste.map((x) => JSON.stringify(x)).join(",\n")}\n]\n`;

export const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

export const sansAccent = (s: string | null | undefined) =>
  (s ?? "").replace(/œ/gi, "oe").replace(/æ/gi, "ae").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const MOTS_VIDES = /\b(le|la|les|l|un|une|de|du|des|d|bar|pub|cafe|club|the|paris|restaurant|brasserie|a|au|aux|chez|et|and)\b/g;

/** A name reduced to what sets the place apart: "Le Bar du Piano-Vache, Paris" → "piano vache". */
export function cle(nom: string): string {
  const brut = sansAccent(nom).replace(/[^a-z0-9]+/g, " ").trim();
  return brut.replace(MOTS_VIDES, " ").replace(/\s+/g, " ").trim() || brut;
}

/** Dice coefficient on pairs of letters, 0 to 1. */
export function ressemblance(a: string, b: string): number {
  const x = cle(a).replace(/ /g, ""), y = cle(b).replace(/ /g, "");
  if (!x || !y) return 0;
  if (x === y) return 1;
  if (x.length < 2 || y.length < 2) return 0;
  const paires = new Map<string, number>();
  for (let i = 0; i < x.length - 1; i++) paires.set(x.slice(i, i + 2), (paires.get(x.slice(i, i + 2)) ?? 0) + 1);
  let communs = 0;
  for (let i = 0; i < y.length - 1; i++) {
    const p = y.slice(i, i + 2), n = paires.get(p) ?? 0;
    if (n) { communs++; paires.set(p, n - 1); }
  }
  return (2 * communs) / (x.length + y.length - 2);
}

export function metres(a: Position, b: Position): number {
  const rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
}

const VOIES: Record<string, string> = { bd: "boulevard", bld: "boulevard", bvd: "boulevard", blvd: "boulevard", av: "avenue", ave: "avenue", pl: "place", r: "rue", crs: "cours", imp: "impasse", pass: "passage", psg: "passage", fg: "faubourg", fbg: "faubourg", sq: "square", st: "saint", ste: "sainte", dr: "docteur", gal: "general", mal: "marechal" };

/** Number and street, comparable from one source to the next: "16 Bd. St-Michel, 75005" → "16 boulevard saint michel". */
export function voie(adresse: string | null | undefined): string {
  const s = sansAccent(adresse).split(/,|\b75\d{3}\b/)[0].replace(/(\d)(bis|ter|b)\b/g, "$1 $2").replace(/[^a-z0-9]+/g, " ").trim();
  return s.split(" ").map((m) => VOIES[m] ?? m).filter((m) => !/^(bis|ter|b|de|du|des|la|le|les|l|d)$/.test(m)).join(" ");
}

export function memeAdresse(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = voie(a), y = voie(b);
  const [nx, ny] = [x.match(/^\d+/)?.[0], y.match(/^\d+/)?.[0]];
  return !!nx && nx === ny && ressemblance(x.replace(/^[\d ]+/, ""), y.replace(/^[\d ]+/, "")) > 0.8;
}

/** The same place in another list: a close name and a close position. The closer the names, the more the positions may differ. */
export function trouver<T extends Position & { nom: string }>(nom: string, position: Position | null, candidats: readonly T[]): T | null {
  let meilleur: T | null = null, note = 0;
  for (const c of candidats) {
    const r = ressemblance(nom, c.nom);
    if (r < 0.72) continue;
    const d = position ? metres(position, c) : Infinity;
    if (d > (r >= 0.95 ? 300 : r >= 0.85 ? 150 : 60)) continue;
    if (r - d / 1000 > note || !meilleur) [meilleur, note] = [c, r - d / 1000];
  }
  return meilleur;
}
