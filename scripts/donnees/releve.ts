/** The 17 bars of the first version. Their prices were noted in early 2026 and never checked again: they stay marked so. */
import { quartierDe } from "./zones.ts";
import type { Quartier } from "./zones.ts";
import { adresseComplete } from "./lieux.ts";
import type { Lieu, Releve, TypeLieu } from "./types.ts";

export const DATE_RELEVE = "début 2026";

export interface BarReleve {
  readonly id: number;
  readonly nom: string;
  /** Its element on the map; absent when the map does not know the bar. */
  readonly osm?: string;
  readonly type?: TypeLieu;
  readonly lat?: number;
  readonly lng?: number;
  readonly adresse?: string;
  readonly site?: string;
  /** Gone, or no longer certain: left out of the places, and told in etat.json. */
  readonly ferme?: { readonly raison: string; readonly source: string };
  readonly danse?: true;
  readonly musique: readonly string[];
  readonly releve: Omit<Releve, "id" | "date">;
}

export interface Retire {
  id: number;
  nom: string;
  raison: string;
  source: string;
}

export function rattacher(lieux: readonly Lieu[], bars: readonly BarReleve[], quartiers: readonly Quartier[]): { lieux: Lieu[]; absents: string[]; retires: Retire[] } {
  const parId = new Map(lieux.map((l) => [l.id, l])), absents: string[] = [], retires: Retire[] = [];
  for (const b of bars) {
    if (b.ferme) {
      retires.push({ id: b.id, nom: b.nom, ...b.ferme });
      continue;
    }
    const releve: Releve = { id: b.id, date: DATE_RELEVE, ...b.releve };
    const l = b.osm ? parId.get(b.osm) : undefined;
    if (b.osm && !l) absents.push(`${b.nom} (${b.osm})`);
    const base: Lieu | null = l ?? (b.osm ? null : seul(b, quartiers));
    if (!base) continue;
    const genres = [...new Set([...(base.genres ?? []), ...(b.danse ? ["danse"] : [])])];
    parId.set(base.id, { ...base, ...(genres.length && { genres }), ...(b.musique.length && { musique: [...b.musique] }), releve });
  }
  return { lieux: [...parId.values()], absents, retires };
}

function seul(b: BarReleve, quartiers: readonly Quartier[]): Lieu | null {
  const q = quartierDe(quartiers, { lat: b.lat!, lng: b.lng! });
  return q && {
    id: `releve-${b.id}`,
    nom: b.nom,
    type: b.type!,
    lat: b.lat!,
    lng: b.lng!,
    ...(b.adresse && { adresse: adresseComplete(b.adresse, q.arrondissement) }),
    arrondissement: q.arrondissement,
    quartier: q.nom,
    ...(b.site && { site: b.site }),
    source: "https://github.com/yanimohellebi26/paris/blob/main/data/releve-2026.json",
  };
}
