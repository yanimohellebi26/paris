import type { Textes } from "../lib/langue";
import type { Ecran } from "./adresse";

/** Title of the tab. `nom`: the place or the area the page is about. */
export function titre(t: Textes, ecran: Ecran, nom?: string): string {
  if (ecran === "accueil") return t.titre;
  if (ecran === "quartier" && nom) return t.titreQuartier(nom);
  if (ecran === "lieu" && nom) return t.titreAutre(nom);
  if (ecran === "invitation") return t.titreSortie;
  if (ecran === "carte" || ecran === "lieu") return t.titreCarte;
  return t.titreAutre(ecran === "introuvable" || ecran === "quartier" ? t.introuvablePage.replace(/\.$/, "") : t[ecran]);
}
