/** Arrondissement and neighbourhood of a position, from the outlines of the 80 official neighbourhoods in OpenStreetMap. */
import type { Position } from "./types.ts";

type Point = [lng: number, lat: number];
type Anneau = Point[];
export interface Quartier {
  nom: string;
  arrondissement: number;
  anneaux: Anneau[];
}

/** A boundary relation, as Overpass gives it with "out geom". */
export interface Contour {
  tags: Record<string, string | undefined>;
  members: { type: string; role: string; geometry?: { lat: number; lon: number }[] }[];
}

/** "Quartier de la Folie-Méricourt" → "Folie-Méricourt". */
export const nomCourt = (nom: string): string => nom.replace(/^Quartier (?:du |des |de la |de l['’]|de |d['’])?/i, "").replace(/^Chapelle$/, "La Chapelle");

const meme = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1];

/** The ways of a boundary come in any order and any direction: they are put end to end. */
export function anneaux(troncons: readonly Anneau[]): Anneau[] {
  const reste = troncons.filter((t) => t.length > 1).map((t) => [...t]);
  const finis: Anneau[] = [];
  while (reste.length) {
    const a = reste.shift()!;
    while (!meme(a[0], a.at(-1)!)) {
      const fin = a.at(-1)!;
      const i = reste.findIndex((t) => meme(t[0], fin) || meme(t.at(-1)!, fin));
      if (i < 0) throw new Error("contour ouvert");
      const [t] = reste.splice(i, 1);
      a.push(...(meme(t[0], fin) ? t : t.reverse()).slice(1));
    }
    finis.push(a);
  }
  return finis;
}

const rond = (x: number) => Math.round(x * 1e5) / 1e5;
export const lireContours = (contours: readonly Contour[]): Quartier[] =>
  contours.map(({ tags, members }) => ({
    nom: nomCourt(tags.name ?? ""),
    // The statistics number holds the arrondissement: 75 11 1 41.
    arrondissement: Number(tags["ref:TRIRIS"]?.slice(3, 5)),
    anneaux: anneaux(members.filter((m) => m.type === "way" && m.role !== "inner").map((m) => (m.geometry ?? []).map((p): Point => [rond(p.lon), rond(p.lat)]))),
  })).sort((a, b) => a.arrondissement - b.arrondissement || a.nom.localeCompare(b.nom, "fr"));

function dedans(x: number, y: number, a: Anneau): boolean {
  let ok = false;
  for (let i = 0, j = a.length - 1; i < a.length; j = i++) {
    const [xi, yi] = a[i], [xj, yj] = a[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ok = !ok;
  }
  return ok;
}

/** null outside Paris. */
export const quartierDe = (quartiers: readonly Quartier[], { lat, lng }: Position): Quartier | null =>
  quartiers.find((q) => q.anneaux.some((a) => dedans(lng, lat, a))) ?? null;

export const codePostal = (arrondissement: number) => `750${String(arrondissement).padStart(2, "0")}`;
