import { useSyncExternalStore } from "react";
import type { Lieu } from "./types";

/** The places a visitor keeps. They stay in the browser. */
const CLE = "paris-gardes";
/** Favourites of the first version, numbered from 1 to 17. */
const ANCIENNE = "pbn-favorites";

const lire = (cle: string): unknown[] => {
  try {
    const v = JSON.parse(localStorage.getItem(cle) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

let gardes: readonly string[] | null = null;
const abonnes = new Set<() => void>();
const tous = () => (gardes ??= lire(CLE).filter((x): x is string => typeof x === "string"));

function ecrire(liste: readonly string[]) {
  gardes = liste;
  try {
    localStorage.setItem(CLE, JSON.stringify(liste));
  } catch {
    // Storage blocked or full: the list lives until the page is closed.
  }
  abonnes.forEach((f) => f());
}

export const basculer = (id: string) => ecrire(tous().includes(id) ? tous().filter((x) => x !== id) : [...tous(), id]);

/** Takes over the favourites of the first version, once. */
export function reprendre(lieux: readonly Lieu[]) {
  const anciens = lire(ANCIENNE);
  if (!anciens.length) return;
  ecrire([...new Set([...tous(), ...lieux.filter((l) => l.releve && anciens.includes(l.releve.id)).map((l) => l.id)])]);
  try {
    localStorage.removeItem(ANCIENNE);
  } catch {
    // Read again next time, without harm.
  }
}

export const useGardes = (): readonly string[] =>
  useSyncExternalStore((f) => {
    abonnes.add(f);
    return () => abonnes.delete(f);
  }, tous);
