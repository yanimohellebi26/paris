import { useSyncExternalStore, type MouseEvent } from "react";
import type { Langue } from "../lib/langue";
import { limace } from "../lib/lieux";
import type { Lieu } from "../lib/types";

/** The address says everything a visitor may want to send: screen, language, hour, filters, place. */
export const CHEMINS = {
  accueil: ["/", "/en"],
  carte: ["/carte", "/en/map"],
  lieu: ["/lieu", "/en/place"],
  quartier: ["/quartier", "/en/area"],
  soiree: ["/soiree", "/en/night-out"],
  sortie: ["/sortie", "/en/meet-up"],
  invitation: ["/sortie/invitation", "/en/meet-up/invitation"],
  premiere: ["/premiere-soiree", "/en/first-night"],
  prix: ["/prix", "/en/prices"],
  introuvable: ["/introuvable", "/en/not-found"],
} as const satisfies Record<string, readonly [string, string]>;
export type Ecran = keyof typeof CHEMINS;

const abonner = (f: () => void) => {
  window.addEventListener("popstate", f);
  return () => window.removeEventListener("popstate", f);
};

/** The visitor has moved from one screen to another since the page was loaded. */
export let enRoute = false;
export function aller(adresse: string, remplacer = false) {
  enRoute = true;
  window.history[remplacer ? "replaceState" : "pushState"](null, "", adresse);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

type Params = Record<string, string | null | undefined>;
/** `suite`: what comes after the screen in the path, for a place or an area. */
export function lien(ecran: Ecran, langue: Langue, params: Params = {}, suite = ""): string {
  const chemin = CHEMINS[ecran][langue === "fr" ? 0 : 1] + (suite && `/${suite}`);
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) p.set(k, v);
  return p.size ? `${chemin}?${p}` : chemin;
}
export const suiteLieu = (l: Pick<Lieu, "id" | "nom">) => `${l.id}/${limace(l.nom)}`;
export const lienLieu = (l: Pick<Lieu, "id" | "nom">, langue: Langue, params: Params = {}) => lien("lieu", langue, params, suiteLieu(l));

export function lireChemin(brut: string): { langue: Langue; ecran: Ecran; suite: string } {
  const chemin = brut.replace(/\/+$/, "") || "/";
  const langue: Langue = /^\/en(\/|$)/.test(chemin) ? "en" : "fr";
  const i = langue === "fr" ? 0 : 1;
  for (const [ecran, c] of Object.entries(CHEMINS) as [Ecran, readonly [string, string]][]) {
    if (chemin === c[i]) return ecran === "lieu" || ecran === "quartier" ? { langue, ecran: "introuvable", suite: "" } : { langue, ecran, suite: "" };
    if ((ecran === "lieu" || ecran === "quartier") && chemin.startsWith(`${c[i]}/`)) return { langue, ecran, suite: chemin.slice(c[i].length + 1) };
  }
  return { langue, ecran: "introuvable", suite: "" };
}

export function useAdresse() {
  const url = useSyncExternalStore(abonner, () => window.location.pathname + window.location.search);
  const [chemin, recherche = ""] = url.split("?");
  return { ...lireChemin(chemin), params: new URLSearchParams(recherche) };
}

/** A real link, that does not reload the page. */
export const suivre = (e: MouseEvent<HTMLAnchorElement>) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  aller(e.currentTarget.pathname + e.currentTarget.search);
  window.scrollTo(0, 0);
};
