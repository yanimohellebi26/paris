/**
 * Evening events, from an export of "Que faire à Paris" that a person downloaded and put in depot/agenda/ (JSON, any name).
 *   npm run donnees:agenda             reads the newest file of the folder
 *   npm run donnees:agenda -- --retirer  takes the agenda off the site
 *
 * This script never goes to the network: the robots.txt of opendata.paris.fr closes its /api/ to robots.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { HORIZON, lireSorties } from "./agenda.ts";
import type { Fiche } from "./agenda.ts";
import { RACINE, ecrire, lire, parLigne } from "./commun.ts";
import type { Salles } from "./lieux.ts";
import type { Lieu } from "./types.ts";
import type { Quartier } from "./zones.ts";

const DEPOT = `${RACINE}depot/agenda/`;
const SORTIE = `${RACINE}public/donnees/agenda.json`;
const etat = lire<Record<string, unknown>>("public/donnees/etat.json");
delete etat.agenda;

if (process.argv.includes("--retirer")) {
  rmSync(SORTIE, { force: true });
  ecrire("public/donnees/etat.json", etat);
  console.log("Agenda retiré.");
  process.exit();
}

mkdirSync(DEPOT, { recursive: true });
const [fichier] = readdirSync(DEPOT).filter((f) => f.endsWith(".json")).map((f) => ({ f, le: statSync(DEPOT + f).mtime })).sort((a, b) => +b.le - +a.le);
if (!fichier) {
  console.error("Aucun export .json dans depot/agenda/.");
  process.exit(1);
}
const jourDe = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(d);
const lu = JSON.parse(readFileSync(DEPOT + fichier.f, "utf8")) as Fiche[] | { results: Fiche[] };
const fiches = Array.isArray(lu) ? lu : lu.results;
const alias = Object.fromEntries(Object.entries(lire<Salles>("data/salles.json")).flatMap(([id, s]) => (s.alias ?? []).map((a) => [a, id])));
const sorties = lireSorties(fiches, { quartiers: lire<Quartier[]>("data/quartiers.json"), lieux: lire<Lieu[]>("public/donnees/lieux.json"), alias, aujourdhui: jourDe(new Date()) });
if (!sorties.length) {
  console.error(`${fichier.f} : aucune sortie du soir dans les ${HORIZON} jours. Rien n'est écrit.`);
  process.exit(1);
}
const avant = existsSync(SORTIE) ? lire<unknown[]>("public/donnees/agenda.json").length : 0;
writeFileSync(SORTIE, parLigne(sorties));
ecrire("public/donnees/etat.json", {
  ...etat,
  agenda: { le: jourDe(fichier.le), sorties: sorties.length, licence: "ODbL 1.0", url: "https://opendata.paris.fr/explore/dataset/que-faire-a-paris-/", credit: "Ville de Paris, Que faire à Paris" },
});
console.log(`${fichier.f} : ${sorties.length} sorties (${avant} avant).`);
