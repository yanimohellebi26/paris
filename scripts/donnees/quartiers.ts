/**
 * Outlines of the 80 official neighbourhoods, from OpenStreetMap. They hardly ever change: asked for by hand, kept in data/.
 *   node scripts/donnees/quartiers.ts
 */
import { writeFileSync } from "node:fs";
import { RACINE, parLigne } from "./commun.ts";
import { contoursDesQuartiers } from "./sources.ts";
import { lireContours } from "./zones.ts";

const quartiers = lireContours(await contoursDesQuartiers());
if (quartiers.length !== 80 || quartiers.some((q) => !q.nom || !(q.arrondissement >= 1 && q.arrondissement <= 20))) throw new Error(`Contours incomplets : ${quartiers.length} quartiers`);
writeFileSync(`${RACINE}data/quartiers.json`, parLigne(quartiers));
