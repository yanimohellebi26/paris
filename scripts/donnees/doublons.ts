/** One place mapped twice: a point and a building, a bar and its club, an old and a new record. */
import { cle, memeAdresse, metres, ressemblance } from "./commun.ts";
import type { Lieu } from "./types.ts";

const serre = (l: Lieu) => cle(l.nom).replace(/ /g, "");

export function memeLieu(a: Lieu, b: Lieu): boolean {
  const d = metres(a, b), adresse = memeAdresse(a.adresse, b.adresse);
  if (serre(a) === serre(b)) {
    // The same sign twice in a street is a chain when both give a different address.
    if (a.adresse && b.adresse && !a.adresseApprochee && !b.adresseApprochee && !adresse) return d < 25;
    return d < 80 || (adresse && d < 300);
  }
  return ressemblance(a.nom, b.nom) > 0.85 && (d < 25 || (adresse && d < 80));
}

const RANG = { concert: 3, club: 2, pub: 1, bar: 0 } as const;
const richesse = (l: Lieu) => Object.keys(l).length + (l.horaires ? 3 : 0) + (l.horairesDate === "controle" ? 2 : 0);

function fusionner(a: Lieu, b: Lieu): Lieu {
  const [garde, autre] = richesse(a) > richesse(b) || (richesse(a) === richesse(b) && a.id < b.id) ? [a, b] : [b, a];
  // Hours travel with their date and their week: taken together, or not at all.
  const { horaires, horairesDu, horairesDate, plages, ferie, ...reste } = autre;
  const heures = garde.horaires || !horaires ? {} : { horaires, horairesDu, horairesDate, plages, ...(ferie && { ferie }) };
  const genres = [...new Set([...(garde.genres ?? []), ...(autre.genres ?? [])])];
  return { ...reste, ...garde, ...heures, type: RANG[a.type] >= RANG[b.type] ? a.type : b.type, ...(genres.length && { genres }) };
}

export function dedoublonner(lieux: readonly Lieu[]): { lieux: Lieu[]; fusions: string[] } {
  const gardes: Lieu[] = [], fusions: string[] = [];
  for (const l of lieux) {
    const i = gardes.findIndex((g) => Math.abs(g.lat - l.lat) < 0.004 && Math.abs(g.lng - l.lng) < 0.006 && memeLieu(g, l));
    if (i < 0) gardes.push(l);
    else {
      const f = fusionner(gardes[i], l);
      fusions.push(`${f.nom} (${f.id}) ← ${f.id === l.id ? `${gardes[i].nom} (${gardes[i].id})` : `${l.nom} (${l.id})`}`);
      gardes[i] = f;
    }
  }
  return { lieux: gardes, fusions };
}
