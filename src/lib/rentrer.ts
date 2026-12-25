/** Getting home: the last metros of the nearest station tonight, and the night buses around. */
import { useEffect, useState } from "react";
import { metres, type Position } from "./lieux";
import { estFerie, jourSemaine, plusJours } from "./nuit";

interface Direction {
  ligne: string;
  vers: string;
  semaine?: string;
  vendredi?: string;
  samedi?: string;
}
export interface Transports {
  /** Day the timetable was downloaded. */
  releve: string;
  valable: { du: string; au: string };
  verifier: string;
  stations: { nom: string; lat: number; lng: number; metro: Direction[] }[];
  noctilien: { nom: string; lat: number; lng: number; lignes: string[] }[];
}
type Nuit = "semaine" | "vendredi" | "samedi";

const PIED = 500;

/** The timetable is that of ordinary nights: holidays, their eves and the end of December have their own. */
export const nuitDeFete = (jour: string): boolean => estFerie(jour) || estFerie(plusJours(jour, 1)) || /-(12-(2[4-9]|3[01])|01-0[1-3])$/.test(jour);
export const nuitDe = (jour: string): Nuit => (["semaine", "semaine", "semaine", "semaine", "vendredi", "samedi", "semaine"] as const)[jourSemaine(jour)];
/** "00:43" → 1483: minutes of the night. */
export const minuteDe = (h: string): number => {
  const [a, b] = h.split(":").map(Number);
  return a * 60 + b + (a < 12 ? 1440 : 0);
};

export function rentrer(t: Transports, de: Position, jour: string) {
  if (jour < t.valable.du || jour > t.valable.au) return null;
  const nuit = nuitDe(jour);
  const station = t.stations.reduce((a, b) => (metres(b, de) < metres(a, de) ? b : a));
  // The nearest stop of each line.
  const arrets = new Map<string, { nom: string; distance: number; lignes: string[] }>();
  const vues = new Set<string>();
  for (const n of t.noctilien.map((x) => ({ ...x, distance: metres(x, de) })).filter((x) => x.distance <= PIED).sort((a, b) => a.distance - b.distance)) {
    const neuves = n.lignes.filter((l) => !vues.has(l));
    if (!neuves.length) continue;
    neuves.forEach((l) => vues.add(l));
    arrets.set(n.nom, { nom: n.nom, distance: arrets.get(n.nom)?.distance ?? n.distance, lignes: [...(arrets.get(n.nom)?.lignes ?? []), ...neuves].sort((a, b) => a.localeCompare(b, "fr", { numeric: true })) });
  }
  return {
    station: station.nom,
    distance: metres(station, de),
    /** A direction without an hour is not served at the end of that evening. */
    metros: station.metro.flatMap((d) => (d[nuit] ? [{ ligne: d.ligne, vers: d.vers.replace(/ \(.*\)$/, ""), heure: d[nuit] }] : [])),
    noctilien: [...arrets.values()],
  };
}

/** From which minute to which the last trains leave, all stations together, on a night of the week and on a Friday or Saturday. */
export function dernieresHeures(t: Transports, nuit: Nuit): [number, number] {
  const parStation = t.stations.flatMap((s) => {
    const h = s.metro.flatMap((d) => (d[nuit] ? [minuteDe(d[nuit])] : []));
    return h.length ? [Math.max(...h)] : [];
  }).sort((a, b) => a - b);
  // Leaves out the odd station closed early: one in ten.
  return [parStation[Math.floor(parStation.length / 10)], parStation.at(-1)!];
}

let demande: Promise<Transports> | null = null;
/** Asked for once, when a page first needs it. null until it comes, and for good when it does not. */
export function useTransports(): Transports | null {
  const [tout, setTout] = useState<Transports | null>(null);
  useEffect(() => {
    let parti = false;
    demande ??= fetch("/donnees/transports.json").then((r) => {
      if (!r.ok) throw new Error(`transports ${r.status}`);
      return r.json();
    }).catch((e) => {
      demande = null;
      throw e;
    });
    demande.then((x) => !parti && setTout(x), () => {});
    return () => {
      parti = true;
    };
  }, []);
  return tout;
}
