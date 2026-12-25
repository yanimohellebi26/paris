import { createContext, useContext } from "react";
import type { Langue, Textes } from "../lib/langue";
import type { Position } from "../lib/lieux";
import type { Moment } from "../lib/nuit";
import type { Lieu, Sortie } from "../lib/types";

export interface Donnees {
  lieux: Lieu[];
  sorties: Sortie[];
  collecte: string;
  /** Day of the export the events come from; null when there is no agenda, and nothing then speaks of events. */
  agenda: string | null;
}

export type EtatPosition = "jamais" | "cherche" | "refus" | "loin" | "ok";

export interface Contexte {
  t: Textes;
  langue: Langue;
  /** Empty until `pret`: the clock does not wait for the places. */
  donnees: Donnees;
  pret: boolean;
  /** The clock of Paris. */
  maintenant: Moment;
  /** The moment the page talks about. */
  moment: Moment;
  /** The visitor picked the hour, or the page shows this evening because it is daytime. */
  estMaintenant: boolean;
  /** null: back to now. */
  choisir: (minute: number | null) => void;
  /** Value of `h` in the address, to carry from one screen to the other. */
  h: string | null;
  position: Position | null;
  etatPosition: EtatPosition;
  localiser: () => void;
}

export const ContextePage = createContext<Contexte | null>(null);
export function usePage(): Contexte {
  const c = useContext(ContextePage);
  if (!c) throw new Error("usePage outside of the page");
  return c;
}
