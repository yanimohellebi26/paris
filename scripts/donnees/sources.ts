/** The open data. Each reader throws when its source is down: the files on line then stay as they are. */
import { pause } from "./commun.ts";
import type { ElementOsm } from "./types.ts";
import type { Contour } from "./zones.ts";

export const USER_AGENT = "agenda-collector/1.0";
/** The French server. The robots.txt of overpass-api.de closes /api/ to robots, so it is no fallback. */
const OVERPASS = "https://overpass.openstreetmap.fr/api/interpreter";

/** GET or POST, patient with a server that asks to wait. */
export async function lireJson<T>(url: string, corps?: URLSearchParams, delai = 180_000): Promise<T> {
  for (let essai = 0; ; essai++) {
    const r = await fetch(url, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(delai), ...(corps && { method: "POST", body: corps }) });
    if (r.ok) return (await r.json()) as T;
    const attente = Number(r.headers.get("retry-after")) || 5 * 2 ** essai;
    await r.body?.cancel();
    if (essai >= 3 || attente > 300 || (r.status !== 429 && r.status < 500)) throw new Error(`${new URL(url).hostname} : HTTP ${r.status}`);
    await pause(attente * 1000);
  }
}

const elements = (ids: readonly string[]) =>
  (["node", "way", "relation"] as const).map((t) => [t, ids.filter((i) => i[0] === t[0]).map((i) => i.slice(1))] as const).filter(([, l]) => l.length).map(([t, l]) => `${t}(id:${l.join(",")});`).join("");

export const requeteOsm = (salles: readonly string[]) => `[out:json][timeout:150];
area["ref:INSEE"="75056"]["boundary"="administrative"]->.p;
(
 nwr["amenity"~"^(bar|pub|nightclub|biergarten|music_venue|karaoke_box)$"]["name"](area.p);
 nwr[~"^(disused|abandoned|was|removed|demolished):amenity$"~"^(bar|pub|nightclub|music_venue)$"](area.p);
 ${elements(salles)}
);
out center meta;`;

async function overpass<T>(data: string): Promise<T[]> {
  const r = await lireJson<{ elements: T[]; remark?: string }>(OVERPASS, new URLSearchParams({ data }));
  // Overpass answers 200 with a remark, and half a list, when it runs out of time.
  if (r.remark) throw new Error(`Overpass : ${r.remark}`);
  return r.elements;
}

export const openStreetMap = (salles: readonly string[]) => overpass<ElementOsm>(requeteOsm(salles));
export const contoursDesQuartiers = () =>
  overpass<Contour>(`[out:json][timeout:120];area["ref:INSEE"="75056"]["boundary"="administrative"]->.p;rel(area.p)["boundary"="administrative"]["admin_level"="10"];out geom;`);

/** Nearest house number, from the national address base (Licence Ouverte), or null beyond 40 m. */
export async function adresseProche(lat: number, lng: number): Promise<string | null> {
  const u = `https://data.geopf.fr/geocodage/reverse?${new URLSearchParams({ lat: String(lat), lon: String(lng), limit: "1", type: "housenumber" })}`;
  const p = (await lireJson<{ features?: { properties: { name: string; distance: number } }[] }>(u, undefined, 20_000)).features?.[0]?.properties;
  return p && p.distance < 40 ? p.name : null;
}
